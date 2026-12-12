import { describe, expect, it } from 'vitest';
import { hasAnyRole, readAccessClaims } from './claims.js';
import { fakeJwt, tokenWithRoles } from '#lib/test/jwt.js';

describe('readAccessClaims', () => {
	it('keeps only Shiftify realm roles', () => {
		expect(readAccessClaims(tokenWithRoles('admin')).roles).toEqual(['admin']);
		expect(readAccessClaims(tokenWithRoles('manager', 'employee')).roles).toEqual([
			'manager',
			'employee'
		]);
	});

	it('reads org_id, employee_id and exp when present', () => {
		const c = readAccessClaims(fakeJwt({ org_id: 'org-1', employee_id: 'emp-7', exp: 1800000000 }));
		expect(c).toEqual({ roles: [], orgId: 'org-1', employeeId: 'emp-7', exp: 1800000000 });
	});

	it('handles UTF-8 names and missing or broken tokens', () => {
		expect(
			readAccessClaims(fakeJwt({ name: 'Žiga Kovačič', realm_access: { roles: ['employee'] } }))
				.roles
		).toEqual(['employee']);
		expect(readAccessClaims(undefined).roles).toEqual([]);
		expect(readAccessClaims('not-a-jwt').roles).toEqual([]);
		expect(readAccessClaims('a.%%%.c').roles).toEqual([]);
	});

	it('hasAnyRole', () => {
		expect(hasAnyRole(['manager'], ['admin', 'manager'])).toBe(true);
		expect(hasAnyRole(['employee'], ['admin', 'manager'])).toBe(false);
	});
});
