/** An unsigned JWT with the given payload; enough for code that only reads claims. */
export function fakeJwt(payload: Record<string, unknown>): string {
	const b64 = (o: unknown) =>
		Buffer.from(JSON.stringify(o))
			.toString('base64')
			.replace(/=+$/, '')
			.replace(/\+/g, '-')
			.replace(/\//g, '_');
	return `${b64({ alg: 'none', typ: 'JWT' })}.${b64(payload)}.sig`;
}

export const tokenWithRoles = (...roles: string[]) =>
	fakeJwt({
		sub: 'u1',
		realm_access: { roles: [...roles, 'offline_access', 'default-roles-shiftify-dev'] }
	});
