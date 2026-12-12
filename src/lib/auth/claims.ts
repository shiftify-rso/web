/** Shiftify roles, as realm roles in Keycloak (general SPEC §1). */
export const ROLES = ['admin', 'manager', 'employee'] as const;
export type Role = (typeof ROLES)[number];

export interface AccessClaims {
	roles: Role[];
	/** Tenant; set by the auth service's claim mapping (O-auth), absent in the bootstrap realm. */
	orgId?: string;
	employeeId?: string;
	/** Expiry, seconds since the epoch. */
	exp?: number;
}

/**
 * Read the claims the UI needs from a Keycloak access token.
 * The signature is not checked: this only decides what to show. bff and the gateway enforce access.
 */
export function readAccessClaims(accessToken: string | undefined): AccessClaims {
	const payload = decodeJwtPayload(accessToken);
	const realmRoles = (payload?.realm_access as { roles?: unknown } | undefined)?.roles;
	const roles = Array.isArray(realmRoles) ? ROLES.filter((r) => realmRoles.includes(r)) : [];
	return {
		roles,
		orgId: typeof payload?.org_id === 'string' ? payload.org_id : undefined,
		employeeId: typeof payload?.employee_id === 'string' ? payload.employee_id : undefined,
		exp: typeof payload?.exp === 'number' ? payload.exp : undefined
	};
}

export function decodeJwtPayload(token: string | undefined): Record<string, unknown> | null {
	const part = token?.split('.')[1];
	if (!part) return null;
	try {
		const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
		const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
		const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
		const json: unknown = JSON.parse(new TextDecoder().decode(bytes));
		return json && typeof json === 'object' ? (json as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}

export function hasAnyRole(roles: readonly Role[], wanted: readonly Role[]): boolean {
	return wanted.some((r) => roles.includes(r));
}
