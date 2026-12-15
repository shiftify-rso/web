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
	AvailabilitySlotInput,
	CreateEmployeeInput,
	CreateScheduleInput,
	ShiftInput,
	EmployeeFieldsFragment,
	Role as GqlRole,
	Seniority,
	WeekFieldsFragment
} from '#lib/graphql/generated/graphql.js';
import { DAYS, toMinutes } from '#lib/availability/week.js';
import * as schedules from './schedule.js';

type StoredEmployee = EmployeeFieldsFragment;
interface MockState {
	employees: StoredEmployee[];
	idempotency: Record<string, string>;
	/** Weekly availability by employee id (the token's employee_id). */
	availability?: Record<string, WeekFieldsFragment>;
	schedules?: schedules.MockSchedule[];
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

interface Context {
	roles: Role[];
	employeeId?: string;
}

function fail(
	message: string,
	classification: string,
	extra: Record<string, string | number> = {}
): never {
	throw new GraphQLError(message, { extensions: { classification, ...extra } });
}

const TIME = /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/;

/** The rules availability applies: valid times, no overlaps within a day; sorted, touching same kinds merged. */
function normalizeWeek(slots: readonly AvailabilitySlotInput[]): AvailabilitySlotInput[] {
	slots.forEach((slot, i) => {
		for (const field of ['start', 'end'] as const) {
			if (!TIME.test(slot[field]) || (field === 'start' && slot.start === '24:00')) {
				fail('Times must be HH:MM between 00:00 and 24:00.', 'BAD_REQUEST', {
					field: `slots[${i}].${field}`,
					code: 'INVALID_TIME'
				});
			}
		}
		if (toMinutes(slot.end) <= toMinutes(slot.start)) {
			fail('end must be after start.', 'BAD_REQUEST', {
				field: `slots[${i}].end`,
				code: 'EMPTY_RANGE'
			});
		}
	});
	const order = slots
		.map((slot, index) => ({ slot, index }))
		.sort(
			(a, b) =>
				DAYS.indexOf(a.slot.day) - DAYS.indexOf(b.slot.day) ||
				toMinutes(a.slot.start) - toMinutes(b.slot.start)
		);
	const merged: AvailabilitySlotInput[] = [];
	for (const { slot, index } of order) {
		const last = merged.at(-1);
		if (last && last.day === slot.day && toMinutes(slot.start) < toMinutes(last.end)) {
			fail('This slot overlaps another slot on the same day.', 'BAD_REQUEST', {
				field: `slots[${index}]`,
				code: 'OVERLAPPING_SLOTS'
			});
		}
		if (last && last.day === slot.day && last.end === slot.start && last.kind === slot.kind) {
			last.end = slot.end;
		} else {
			merged.push({ ...slot });
		}
	}
	return merged;
}

function requireRole(roles: Role[], allowed: Role[]) {
	if (!allowed.some((r) => roles.includes(r))) {
		fail(`Requires role ${allowed.join(' or ')}.`, 'FORBIDDEN');
	}
}

function requireEmployee(ctx: Context): string {
	if (!ctx.employeeId) {
		fail(
			'Only employees have availability; the access token carries no employee_id.',
			'FORBIDDEN',
			{
				code: 'EMPLOYEE_REQUIRED'
			}
		);
	}
	return ctx.employeeId;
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
	const weekOf = (employeeId: string): WeekFieldsFragment =>
		state.availability?.[employeeId] ?? { employeeId, version: 0, updatedAt: null, slots: [] };
	/** An employee as GraphQL sees it: graphql-js calls `availability` only when the query selects it. */
	const withAvailability = (employee: StoredEmployee) => ({
		...employee,
		availability: () => weekOf(employee.id)
	});

	const MANAGERS: Role[] = ['admin', 'manager'];
	const EVERYONE: Role[] = ['admin', 'manager', 'employee'];
	/** A schedule the caller may see: employees see published ones only. */
	function visible(id: string, ctx: Context): schedules.MockSchedule | null {
		const found = (state.schedules ?? []).find((s) => s.id === id);
		if (!found) return null;
		return found.status === 'PUBLISHED' || MANAGERS.some((r) => ctx.roles.includes(r))
			? found
			: null;
	}
	function editable(id: string, ctx: Context): schedules.MockSchedule {
		requireRole(ctx.roles, MANAGERS);
		return visible(id, ctx) ?? schedules.scheduleNotFound();
	}
	/** After an edit: validate the new version, save, and answer it with the edited thing. */
	function edited<K extends string, T>(schedule: schedules.MockSchedule, key: K, value: T) {
		schedule.validation = schedules.mockValidation(schedule, (id) => state.availability?.[id]);
		save();
		return { [key]: value, version: schedule.version, validation: schedule.validation } as Record<
			K,
			T
		> & {
			version: number;
			validation: schedules.MockSchedule['validation'];
		};
	}

	const rootValue = {
		schedules(_: unknown, ctx: Context) {
			requireRole(ctx.roles, EVERYONE);
			return (state.schedules ?? [])
				.filter((s) => visible(s.id, ctx))
				.sort((a, b) => b.periodStart.localeCompare(a.periodStart));
		},
		schedule(args: { id: string }, ctx: Context) {
			requireRole(ctx.roles, EVERYONE);
			return visible(args.id, ctx);
		},
		createSchedule(args: { input: CreateScheduleInput }, ctx: Context) {
			requireRole(ctx.roles, MANAGERS);
			const schedule = schedules.createSchedule(args.input);
			state.schedules = [...(state.schedules ?? []), schedule];
			save();
			return schedule;
		},
		addShift(args: { scheduleId: string; input: ShiftInput }, ctx: Context) {
			const schedule = editable(args.scheduleId, ctx);
			return edited(schedule, 'shift', schedules.addShift(schedule, args.input));
		},
		assignEmployee(
			args: { scheduleId: string; shiftId: string; positionId: string; employeeId: string },
			ctx: Context
		) {
			const schedule = editable(args.scheduleId, ctx);
			const assignment = schedules.assign(schedule, args.shiftId, args.positionId, args.employeeId);
			return edited(schedule, 'assignment', assignment);
		},
		unassignEmployee(args: { scheduleId: string; assignmentId: string }, ctx: Context) {
			const schedule = editable(args.scheduleId, ctx);
			return edited(schedule, 'assignment', schedules.unassign(schedule, args.assignmentId));
		},
		employees(args: { first?: number | null; after?: string | null }, ctx: Context) {
			requireRole(ctx.roles, ['admin', 'manager']);
			const first = args.first ?? 50;
			if (first < 1 || first > 100) fail('first must be between 1 and 100.', 'BAD_REQUEST');
			const all = sorted();
			const start = args.after ? decodeCursor(args.after) + 1 : 0;
			const page = all.slice(start, start + first);
			const edges = page.map((node, i) => ({
				cursor: encodeCursor(start + i),
				node: withAvailability(node)
			}));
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
		myAvailability(_: unknown, ctx: Context) {
			requireRole(ctx.roles, ['admin', 'manager', 'employee']);
			return weekOf(requireEmployee(ctx));
		},
		employeeAvailability(args: { employeeId: string }, ctx: Context) {
			requireRole(ctx.roles, ['admin', 'manager']);
			return weekOf(args.employeeId);
		},
		setMyAvailability(
			args: { slots: AvailabilitySlotInput[]; expectedVersion?: number | null },
			ctx: Context
		) {
			requireRole(ctx.roles, ['admin', 'manager', 'employee']);
			const employeeId = requireEmployee(ctx);
			const current = weekOf(employeeId);
			if (args.expectedVersion != null && args.expectedVersion !== current.version) {
				fail('The availability changed since it was read.', 'BAD_REQUEST', {
					code: 'STALE_VERSION',
					currentVersion: current.version
				});
			}
			const slots = normalizeWeek(args.slots);
			if (JSON.stringify(slots) === JSON.stringify(current.slots)) return current;
			const week: WeekFieldsFragment = {
				employeeId,
				version: current.version + 1,
				updatedAt: new Date().toISOString(),
				slots
			};
			state.availability = { ...state.availability, [employeeId]: week };
			save();
			return week;
		},
		employee(args: { id: string }, ctx: Context) {
			requireRole(ctx.roles, ['admin', 'manager']);
			const employee = state.employees.find((e) => e.id === args.id);
			return employee ? withAvailability(employee) : null;
		},
		createEmployee(args: { input: CreateEmployeeInput }, ctx: Context) {
			requireRole(ctx.roles, ['admin']);
			const input = args.input;
			const key = input.idempotencyKey;
			if (key && state.idempotency[key]) {
				const existing = state.employees.find((e) => e.id === state.idempotency[key]);
				if (existing) return withAvailability(existing);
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
			return withAvailability(employee);
		}
	};

	return {
		async execute({ query, variables, operationName, token }) {
			const { roles, employeeId } = readAccessClaims(token);
			return graphql({
				schema,
				source: query,
				rootValue,
				variableValues: variables,
				operationName,
				contextValue: { roles, employeeId } satisfies Context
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
