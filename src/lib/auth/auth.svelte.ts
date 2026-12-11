import { UserManager, WebStorageStateStore, type User } from 'oidc-client-ts';
import type { AppConfig } from '#lib/config.js';
import { readAccessClaims, type AccessClaims } from './claims';

/** Where to return after login; carried through Keycloak in the OIDC `state`. */
interface LoginState {
	returnTo: string;
}

/**
 * Login state for the whole app (OIDC authorization code flow with PKCE against Keycloak).
 *
 * Tokens live in sessionStorage (cleared when the tab closes) and are refreshed with the refresh
 * token before they expire. The access token goes to bff as a Bearer token; this class only reads
 * its claims to decide what the UI shows.
 */
class Auth {
	user = $state<User | null>(null);
	ready = $state(false);
	/** True from "Sign out" until the browser has left for Keycloak's logout page. */
	signingOut = $state(false);
	claims: AccessClaims = $derived(readAccessClaims(this.user?.access_token));
	authenticated = $derived(this.user !== null && !this.user.expired);

	#manager: UserManager | null = null;

	get manager(): UserManager {
		if (!this.#manager) throw new Error('auth.init() has not run');
		return this.#manager;
	}

	async init(config: AppConfig): Promise<void> {
		if (this.#manager) return;
		const origin = window.location.origin;
		const manager = new UserManager({
			authority: config.authority,
			client_id: config.clientId,
			redirect_uri: `${origin}/callback`,
			post_logout_redirect_uri: `${origin}/signed-out`,
			response_type: 'code',
			scope: 'openid profile email',
			automaticSilentRenew: true,
			userStore: new WebStorageStateStore({ store: window.sessionStorage })
		});
		manager.events.addUserLoaded((u) => {
			this.user = u;
		});
		manager.events.addUserUnloaded(() => {
			this.user = null;
		});
		manager.events.addUserSignedOut(() => {
			this.user = null;
		});
		manager.events.addSilentRenewError((err) => console.warn('token refresh failed', err));
		// Refresh normally happens a minute before expiry; if it failed, the session is over.
		manager.events.addAccessTokenExpired(() => {
			this.user = null;
		});
		this.#manager = manager;

		let user = await manager.getUser();
		if (user?.expired && user.refresh_token) {
			user = await manager.signinSilent().catch(() => null);
		}
		this.user = user && !user.expired ? user : null;
		this.ready = true;
	}

	/** Send the browser to Keycloak's login page; afterwards /callback returns to `returnTo`. */
	async login(returnTo = '/'): Promise<void> {
		await this.manager.signinRedirect({ state: { returnTo } satisfies LoginState });
	}

	/** Finish the login on /callback. Returns the path to continue to. */
	async completeLogin(): Promise<string> {
		const user = await this.manager.signinRedirectCallback();
		this.user = user;
		const returnTo = (user.state as LoginState | undefined)?.returnTo;
		return returnTo?.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/';
	}

	/** End the Keycloak session too, then land on /signed-out. */
	async logout(): Promise<void> {
		// signoutRedirect() clears the local user before it redirects. Without this flag the login
		// guard would see "no user", start a new login and cancel the logout redirect; Keycloak's
		// session would survive and sign the user straight back in.
		this.signingOut = true;
		try {
			await this.manager.signoutRedirect();
		} catch (err) {
			this.signingOut = false;
			throw err;
		}
	}

	get accessToken(): string | undefined {
		return this.authenticated ? this.user?.access_token : undefined;
	}

	get displayName(): string {
		const p = this.user?.profile;
		return p?.name ?? p?.preferred_username ?? p?.email ?? 'Signed in';
	}
}

export const auth = new Auth();
