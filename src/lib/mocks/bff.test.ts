import { describe, expect, it } from 'vitest';
import { print } from 'graphql';
import { createMockBff } from './bff.js';
import { CreateEmployeeMutation, EmployeesQuery } from '#lib/graphql/operations.js';
import { tokenWithRoles } from '#lib/test/jwt.js';

const admin = tokenWithRoles('admin');
const manager = tokenWithRoles('manager');
const employee = tokenWithRoles('employee');
const list = print(EmployeesQuery);
const create = print(CreateEmployeeMutation);

const newEmployee = {
	name: 'Mojca Novak',
	email: 'mojca@shiftify.test',
	role: 'EMPLOYEE',
	seniority: 'MID',
	contractHoursPerWeek: 32
};

type ListData = {
	employees: {
		edges: { cursor: string; node: { name: string } }[];
		pageInfo: { hasNextPage: boolean; endCursor: string };
	};
};

describe('mock bff', () => {
	it("runs the app's own operations against the bff contract", async () => {
		const bff = createMockBff();
		const r = await bff.execute({ query: list, variables: { first: 5 }, token: manager });
		expect(r.errors).toBeUndefined();
		const data = r.data as ListData;
		expect(data.employees.edges).toHaveLength(5);
		expect(data.employees.pageInfo.hasNextPage).toBe(true);
	});

	it('pages through all employees in name order with cursors', async () => {
		const bff = createMockBff();
		const names: string[] = [];
		let after: string | null = null;
		for (let i = 0; i < 10; i++) {
			const r = await bff.execute({ query: list, variables: { first: 5, after }, token: admin });
			const data = r.data as ListData;
			names.push(...data.employees.edges.map((e) => e.node.name));
			if (!data.employees.pageInfo.hasNextPage) break;
			after = data.employees.pageInfo.endCursor;
		}
		expect(names).toHaveLength(bff.employees.length);
		expect([...names].sort(new Intl.Collator('sl').compare)).toEqual(names);
	});

	it('enforces roles like bff: employees for admin/manager, createEmployee for admin', async () => {
		const bff = createMockBff();
		const denied = await bff.execute({ query: list, token: employee });
		expect(denied.errors?.[0].extensions).toMatchObject({ classification: 'FORBIDDEN' });
		const managerCreate = await bff.execute({
			query: create,
			variables: { input: newEmployee },
			token: manager
		});
		expect(managerCreate.errors?.[0].extensions).toMatchObject({ classification: 'FORBIDDEN' });
	});

	it('creates an employee, rejects duplicate emails and honours the idempotency key', async () => {
		const bff = createMockBff();
		const before = bff.employees.length;
		const input = { ...newEmployee, idempotencyKey: 'k-1' };
		const first = await bff.execute({ query: create, variables: { input }, token: admin });
		const retry = await bff.execute({ query: create, variables: { input }, token: admin });
		expect(first.errors).toBeUndefined();
		expect(retry.data).toEqual(first.data);
		expect(bff.employees.length).toBe(before + 1);

		const dup = await bff.execute({
			query: create,
			variables: { input: { ...newEmployee, email: 'MOJCA@shiftify.test' } },
			token: admin
		});
		expect(dup.errors?.[0].extensions).toEqual({
			classification: 'BAD_REQUEST',
			field: 'email',
			code: 'EMAIL_TAKEN'
		});
	});

	it('validates hours and rejects queries the schema does not allow', async () => {
		const bff = createMockBff();
		const hours = await bff.execute({
			query: create,
			variables: { input: { ...newEmployee, contractHoursPerWeek: 0 } },
			token: admin
		});
		expect(hours.errors?.[0].extensions).toMatchObject({
			field: 'contractHoursPerWeek',
			code: 'HOURS_OUT_OF_RANGE'
		});
		const bad = await bff.execute({ query: '{ employees { totalCount } }', token: admin });
		expect(bad.errors?.[0].message).toMatch(/totalCount/);
	});

	it('persists to the given storage', async () => {
		const store = new Map<string, string>();
		const storage = {
			getItem: (k: string) => store.get(k) ?? null,
			setItem: (k: string, v: string) => void store.set(k, v)
		};
		await createMockBff({ storage }).execute({
			query: create,
			variables: { input: newEmployee },
			token: admin
		});
		expect(createMockBff({ storage }).employees.some((e) => e.email === newEmployee.email)).toBe(
			true
		);
	});
});
