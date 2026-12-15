import { describe, expect, it } from 'vitest';
import { print } from 'graphql';
import { createMockBff } from './bff.js';
import {
	EmployeeAvailabilityQuery,
	MyAvailabilityQuery,
	SetMyAvailabilityMutation,
	TeamAvailabilityQuery
} from '#lib/graphql/operations.js';
import { fakeJwt, tokenWithRoles } from '#lib/test/jwt.js';

const ana = fakeJwt({ realm_access: { roles: ['employee'] }, employee_id: 'emp-001' });
const manager = tokenWithRoles('manager');
const mine = print(MyAvailabilityQuery);
const set = print(SetMyAvailabilityMutation);

type Week = { version: number; slots: { day: string; start: string; end: string; kind: string }[] };

describe('mock bff availability', () => {
	it('saves a normalized week with a new version and ignores an unchanged one', async () => {
		const bff = createMockBff();
		const slots = [
			{ day: 'TUESDAY', start: '08:00', end: '12:00', kind: 'PREFER' },
			{ day: 'MONDAY', start: '12:00', end: '16:00', kind: 'PREFER' },
			{ day: 'MONDAY', start: '08:00', end: '12:00', kind: 'PREFER' }
		];

		const saved = await bff.execute({
			query: set,
			variables: { slots, expectedVersion: 0 },
			token: ana
		});
		const week = (saved.data as { setMyAvailability: Week }).setMyAvailability;
		expect(week.version).toBe(1);
		expect(week.slots).toEqual([
			{ day: 'MONDAY', start: '08:00', end: '16:00', kind: 'PREFER' },
			{ day: 'TUESDAY', start: '08:00', end: '12:00', kind: 'PREFER' }
		]);

		const again = await bff.execute({
			query: set,
			variables: { slots, expectedVersion: 1 },
			token: ana
		});
		expect((again.data as { setMyAvailability: Week }).setMyAvailability.version).toBe(1);

		const read = await bff.execute({ query: mine, token: ana });
		expect((read.data as { myAvailability: Week }).myAvailability.slots).toHaveLength(2);
	});

	it('refuses a stale version, overlaps and callers without employee_id', async () => {
		const bff = createMockBff();
		await bff.execute({ query: set, variables: { slots: [], expectedVersion: 0 }, token: ana });
		await bff.execute({
			query: set,
			variables: { slots: [{ day: 'MONDAY', start: '08:00', end: '09:00', kind: 'PREFER' }] },
			token: ana
		});

		const stale = await bff.execute({
			query: set,
			variables: { slots: [], expectedVersion: 0 },
			token: ana
		});
		expect(stale.errors?.[0].extensions).toMatchObject({
			code: 'STALE_VERSION',
			currentVersion: 1
		});

		const overlap = await bff.execute({
			query: set,
			variables: {
				slots: [
					{ day: 'MONDAY', start: '08:00', end: '10:00', kind: 'PREFER' },
					{ day: 'MONDAY', start: '09:00', end: '11:00', kind: 'UNAVAILABLE' }
				]
			},
			token: ana
		});
		expect(overlap.errors?.[0].extensions).toMatchObject({
			field: 'slots[1]',
			code: 'OVERLAPPING_SLOTS'
		});

		const noEmployee = await bff.execute({ query: mine, token: manager });
		expect(noEmployee.errors?.[0].extensions).toMatchObject({
			classification: 'FORBIDDEN',
			code: 'EMPLOYEE_REQUIRED'
		});
	});

	it("lets managers, not employees, read someone's week", async () => {
		const bff = createMockBff();
		const query = print(EmployeeAvailabilityQuery);

		const read = await bff.execute({ query, variables: { employeeId: 'emp-001' }, token: manager });
		expect(read.errors).toBeUndefined();
		expect(read.data).toMatchObject({
			employee: { name: 'Ana Novak' },
			employeeAvailability: { version: 0, slots: [] }
		});

		const denied = await bff.execute({ query, variables: { employeeId: 'emp-001' }, token: ana });
		expect(denied.errors?.[0].extensions).toMatchObject({ classification: 'FORBIDDEN' });
	});

	it('loads the whole team with availability in one query', async () => {
		const bff = createMockBff();
		await bff.execute({
			query: set,
			variables: { slots: [{ day: 'FRIDAY', start: '12:00', end: '20:00', kind: 'PREFER' }] },
			token: ana
		});

		const team = await bff.execute({
			query: print(TeamAvailabilityQuery),
			variables: { first: 100 },
			token: manager
		});

		expect(team.errors).toBeUndefined();
		const nodes = (
			team.data as { employees: { edges: { node: { id: string; availability: Week } }[] } }
		).employees.edges.map((edge) => edge.node);
		expect(nodes.find((node) => node.id === 'emp-001')?.availability).toMatchObject({
			version: 1,
			slots: [{ day: 'FRIDAY', start: '12:00', end: '20:00', kind: 'PREFER' }]
		});
		expect(
			nodes.filter((node) => node.id !== 'emp-001').map((node) => node.availability.version)
		).toEqual(nodes.filter((node) => node.id !== 'emp-001').map(() => 0));
	});
});
