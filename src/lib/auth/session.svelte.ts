import type Keycloak from 'keycloak-js';

export type AppRole = 'admin' | 'manager' | 'employee' | null;
export type AuthState = {
	status: 'loading' | 'authenticated' | 'error';
	client: Keycloak | null;
	name: string;
	role: AppRole;
	error: string;
};

export const SESSION_KEY = Symbol('shiftify-auth-session');

export function roleFromToken(token: Keycloak['tokenParsed']): AppRole {
	const roles = token?.realm_access?.roles ?? [];
	if (roles.includes('admin')) return 'admin';
	if (roles.includes('manager')) return 'manager';
	if (roles.includes('employee')) return 'employee';
	return null;
}
