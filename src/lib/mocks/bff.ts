/**
 * In-browser stand-in for bff while it is not deployed (config `mock: true`).
 *
 * It executes requests against the real contract (bff/contracts/schema.graphql) with graphql-js,
 * so a query the real bff would reject fails here too. It also applies the contract's rules:
 * roles from the access token, validation errors with field + code, and idempotent creates.
 * Data is in memory, optionally persisted to a Storage (localStorage in the browser).
 */
import { GraphQLError, buildSchema, graphql, type ExecutionResult } from 'graphql';
import schemaSource from '#lib/graphql/schema.graphql?raw';
import { readAccessClaims, type Role } from '#lib/auth/claims.js';
import type {
	CreateEmployeeInput,
	EmployeeFieldsFragment,
	Role as GqlRole,
	Seniority
} from '#lib/graphql/generated/graphql.js';

type StoredEmployee = EmployeeFieldsFragment;
interface MockState {
	employees: StoredEmployee[];
	idempotency: Record<string, string>;
}

const STORAGE_KEY = 'shiftify.mock-bff.v1';
const schema = buildSchema(schemaSource);

const SEED: [string, GqlRole, Seniority, number][] = [
	['Ana Novak', 'MANAGER', 'SENIOR', 40],
	['Marko Horvat', 'EMPLOYEE', 'SENIOR', 40],
	['Maja Kovačič', 'EMPLOYEE', 'MID', 32],
	['Luka Krajnc', 'EMPLOYEE', 'JUNIOR', 40],
	['Nina Zupan', 'EMPLOYEE', 'MID', 20],
	['Jan Potočnik', 'EMPLOYEE', 'INTERN', 16],
	['Eva Kos', 'MANAGER', 'SENIOR', 40],
	['Tim Vidmar', 'EMPLOYEE', 'JUNIOR', 30],
	['Sara Golob', 'EMPLOYEE', 'MID', 40],
	['Žiga Turk', 'EMPLOYEE', 'SENIOR', 35],
	['Petra Mlakar', 'ADMIN', 'MID', 40],
	['Rok Kralj', 'EMPLOYEE', 'INTERN', 12]
];

export function seedEmployees(): StoredEmployee[] {
	return SEED.map(([name, role, seniority, hours], i) => ({
		id: `emp-${String(i + 1).padStart(3, '0')}`,
		name,
		email: `${name
			.split(' ')[0]
			.toLowerCase()
			.normalize('NFD')
			.replace(/\p{Diacritic}/gu, '')}@shiftify.test`,
		role,
		seniority,
		contractHoursPerWeek: hours,
		departmentIds: [],
		skillIds: []
	}));
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const collator = new Intl.Collator('sl', { sensitivity: 'base' });

function fail(message: string, classification: string, extra: Record<string, string> = {}): never {
	throw new GraphQLError(message, { extensions: { classification, ...extra } });
}

function requireRole(roles: Role[], allowed: Role[]) {
	if (!allowed.some((r) => roles.includes(r))) {
		fail(`Requires role ${allowed.join(' or ')}.`, 'FORBIDDEN');
	}
}

const encodeCursor = (index: number) => btoa(`employee:${index}`);
function decodeCursor(cursor: string): number {
	const match = /^employee:(\d+)$/.exec(atob(cursor));
	if (!match) fail('Invalid cursor.', 'BAD_REQUEST');
	return Number(match[1]);
}

export interface MockBff {
	execute(req: {
		query: string;
		variables?: Record<string, unknown>;
		operationName?: string;
		token: string;
	}): Promise<ExecutionResult>;
	reset(): void;
	readonly employees: readonly StoredEmployee[];
}

export function createMockBff(
	options: { storage?: Pick<Storage, 'getItem' | 'setItem'> } = {}
): MockBff {
	const { storage } = options;
	let state: MockState = load();

	function load(): MockState {
		try {
			const raw = storage?.getItem(STORAGE_KEY);
			if (raw) return JSON.parse(raw) as MockState;
		} catch {
			// corrupt or unavailable storage: start from the seed
		}
		return { employees: seedEmployees(), idempotency: {} };
	}
	function save() {
		try {
			storage?.setItem(STORAGE_KEY, JSON.stringify(state));
		} catch {
			// storage full or blocked: keep the in-memory state
		}
	}
	const sorted = () => [...state.employees].sort((a, b) => collator.compare(a.name, b.name));

	const rootValue = {
		employees(args: { first?: number | null; after?: string | null }, ctx: { roles: Role[] }) {
			requireRole(ctx.roles, ['admin', 'manager']);
			const first = args.first ?? 50;
			if (first < 1 || first > 100) fail('first must be between 1 and 100.', 'BAD_REQUEST');
			const all = sorted();
			const start = args.after ? decodeCursor(args.after) + 1 : 0;
			const page = all.slice(start, start + first);
			const edges = page.map((node, i) => ({ cursor: encodeCursor(start + i), node }));
			return {
				edges,
				pageInfo: {
					hasNextPage: start + first < all.length,
					hasPreviousPage: start > 0,
					startCursor: edges[0]?.cursor ?? null,
					endCursor: edges.at(-1)?.cursor ?? null
				}
			};
		},
		employee(args: { id: string }, ctx: { roles: Role[] }) {
			requireRole(ctx.roles, ['admin', 'manager']);
			return state.employees.find((e) => e.id === args.id) ?? null;
		},
		createEmployee(args: { input: CreateEmployeeInput }, ctx: { roles: Role[] }) {
			requireRole(ctx.roles, ['admin']);
			const input = args.input;
			const key = input.idempotencyKey;
			if (key && state.idempotency[key]) {
				const existing = state.employees.find((e) => e.id === state.idempotency[key]);
				if (existing) return existing;
			}
			const name = input.name.trim();
			const email = input.email.trim();
			if (name.length === 0 || name.length > 200) {
				fail('Name must be 1–200 characters.', 'BAD_REQUEST', {
					field: 'name',
					code: 'NAME_REQUIRED'
				});
			}
			if (!EMAIL.test(email)) {
				fail('Invalid email address.', 'BAD_REQUEST', { field: 'email', code: 'INVALID_EMAIL' });
			}
			if (state.employees.some((e) => e.email.toLowerCase() === email.toLowerCase())) {
				fail('Email already in use.', 'BAD_REQUEST', { field: 'email', code: 'EMAIL_TAKEN' });
			}
			if (!(input.contractHoursPerWeek > 0 && input.contractHoursPerWeek <= 80)) {
				fail('Contract hours out of range.', 'BAD_REQUEST', {
					field: 'contractHoursPerWeek',
					code: 'HOURS_OUT_OF_RANGE'
				});
			}
			const employee: StoredEmployee = {
				id: crypto.randomUUID(),
				name,
				email,
				role: input.role,
				seniority: input.seniority,
				contractHoursPerWeek: input.contractHoursPerWeek,
				departmentIds: (input.departmentIds ?? []).map(String),
				skillIds: (input.skillIds ?? []).map(String)
			};
			state.employees.push(employee);
			if (key) state.idempotency[key] = employee.id;
			save();
			return employee;
		}
	};

	return {
		async execute({ query, variables, operationName, token }) {
			const { roles } = readAccessClaims(token);
			return graphql({
				schema,
				source: query,
				rootValue,
				variableValues: variables,
				operationName,
				contextValue: { roles }
			});
		},
		reset() {
			state = { employees: seedEmployees(), idempotency: {} };
			save();
		},
		get employees() {
			return state.employees;
		}
	};
}
