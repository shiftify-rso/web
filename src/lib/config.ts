/**
 * Runtime configuration, fetched from /config.json when the app starts.
 *
 * The same image runs in dev and prod, so nothing environment-specific is baked into the build:
 * in the cluster, nginx serves /config.json from a ConfigMap (Helm values, SPEC → Configuration);
 * with `npm run dev`, Vite serves static/config.json.
 */
export interface AppConfig {
	/** OIDC issuer. A path (e.g. /auth/realms/shiftify-dev) is resolved against the page's origin. */
	authority: string;
	/** Keycloak client id (public client, PKCE). */
	clientId: string;
	/** BFF GraphQL endpoint; a path is resolved against the page's origin. */
	graphqlUrl: string;
	/** Schedule REST API prefix; a path is resolved against the page's origin. */
	scheduleUrl: string;
	/** Use the in-browser GraphQL and schedule mocks instead of the deployed services. */
	mock: boolean;
}

export const DEFAULT_CONFIG: AppConfig = {
	authority: '/auth/realms/shiftify-dev',
	clientId: 'web',
	graphqlUrl: '/graphql',
	scheduleUrl: '/api/schedule',
	mock: false
};

/** Merge a fetched config over the defaults, ignoring unknown keys and wrong types. */
export function parseConfig(raw: unknown, origin: string): AppConfig {
	const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
	const str = (key: 'authority' | 'clientId' | 'graphqlUrl' | 'scheduleUrl') =>
		typeof src[key] === 'string' && src[key] !== '' ? src[key] : DEFAULT_CONFIG[key];
	return {
		authority: absolute(str('authority'), origin),
		clientId: str('clientId'),
		graphqlUrl: absolute(str('graphqlUrl'), origin),
		scheduleUrl: absolute(str('scheduleUrl'), origin),
		mock: typeof src.mock === 'boolean' ? src.mock : DEFAULT_CONFIG.mock
	};
}

function absolute(url: string, origin: string): string {
	return new URL(url, origin).toString().replace(/\/$/, '');
}

export async function loadConfig(fetchFn: typeof fetch, origin: string): Promise<AppConfig> {
	try {
		const res = await fetchFn('/config.json', { cache: 'no-store' });
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		return parseConfig(await res.json(), origin);
	} catch (err) {
		console.warn('config.json not loaded, using defaults', err);
		return parseConfig({}, origin);
	}
}
