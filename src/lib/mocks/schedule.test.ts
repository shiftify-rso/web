import { describe, expect, it } from 'vitest';
import { print } from 'graphql';
import { createMockBff } from './bff.js';
import {
	AddShiftMutation,
	AssignEmployeeMutation,
	CreateScheduleMutation,
	ScheduleQuery,
	SchedulesQuery,
	SetMyAvailabilityMutation,
	UnassignEmployeeMutation
} from '#lib/graphql/operations.js';
import { ANY_POSITION } from '#lib/schedule/planner.js';
import { fakeJwt, tokenWithRoles } from '#lib/test/jwt.js';

const manager = tokenWithRoles('manager');
const employee = fakeJwt({ realm_access: { roles: ['employee'] }, employee_id: 'emp-002' });

type Data = Record<string, Record<string, unknown>>;

async function draft(bff: ReturnType<typeof createMockBff>) {
	const created = await bff.execute({
		query: print(CreateScheduleMutation),
		variables: { input: { periodStart: '2026-12-14', periodEnd: '2026-12-20' } },
		token: manager
	});
	return (created.data as Data).createSchedule.id as string;
}

async function shift(
	bff: ReturnType<typeof createMockBff>,
	scheduleId: string,
	day: number,
	count = 1
) {
	const added = await bff.execute({
		query: print(AddShiftMutation),
		variables: {
			scheduleId,
			input: {
				startsAt: `2026-12-${day}T08:00:00+01:00`,
				endsAt: `2026-12-${day}T18:00:00+01:00`,
				slots: [{ positionId: ANY_POSITION, count }]
			}
		},
		token: manager
	});
	return (added.data as Data).addShift.shift as { id: string };
}

function assign(
	bff: ReturnType<typeof createMockBff>,
	scheduleId: string,
	shiftId: string,
	employeeId: string
) {
	return bff.execute({
		query: print(AssignEmployeeMutation),
		variables: { scheduleId, shiftId, positionId: ANY_POSITION, employeeId },
		token: manager
	});
}

describe('mock bff schedule', () => {
	it('builds a draft and checks the default rules after each edit', async () => {
		const bff = createMockBff();
		const id = await draft(bff);
		let last;
		for (const day of [14, 15, 16, 17, 18]) {
			const { id: shiftId } = await shift(bff, id, day);
			last = await assign(bff, id, shiftId, 'emp-002');
		}
		const change = (last?.data as Data).assignEmployee as {
			version: number;
			validation: { status: string; canPublish: boolean; violations: { ruleType: string }[] };
		};
		expect(change.version).toBe(11);
		expect(change.validation.status).toBe('VIOLATIONS');
		expect(change.validation.canPublish).toBe(false);
		expect(change.validation.violations.map((v) => v.ruleType)).toEqual(['max_hours_per_week']);

		const read = await bff.execute({
			query: print(ScheduleQuery),
			variables: { id },
			token: manager
		});
		const schedule = (read.data as Data).schedule as {
			shifts: unknown[];
			assignments: { id: string }[];
		};
		expect(schedule.shifts).toHaveLength(5);

		const removed = await bff.execute({
			query: print(UnassignEmployeeMutation),
			variables: { scheduleId: id, assignmentId: schedule.assignments[0].id },
			token: manager
		});
		expect(((removed.data as Data).unassignEmployee.validation as { status: string }).status).toBe(
			'VALID'
		);
	});

	it('marks unavailable time as a hard violation', async () => {
		const bff = createMockBff();
		await bff.execute({
			query: print(SetMyAvailabilityMutation),
			variables: { slots: [{ day: 'MONDAY', start: '00:00', end: '24:00', kind: 'UNAVAILABLE' }] },
			token: employee
		});
		const id = await draft(bff);
		const { id: shiftId } = await shift(bff, id, 14);
		const result = await assign(bff, id, shiftId, 'emp-002');
		const validation = (result.data as Data).assignEmployee.validation as {
			violations: { ruleType: string; hard: boolean }[];
		};
		expect(validation.violations).toEqual([
			expect.objectContaining({ ruleType: 'respect_unavailability', hard: true })
		]);
	});

	it('refuses full slots, shifts outside the period, and shows employees no drafts', async () => {
		const bff = createMockBff();
		const id = await draft(bff);
		const { id: shiftId } = await shift(bff, id, 14);
		await assign(bff, id, shiftId, 'emp-002');
		const full = await assign(bff, id, shiftId, 'emp-003');
		expect(full.errors?.[0].extensions).toMatchObject({
			classification: 'BAD_REQUEST',
			code: 'SLOTS_FULL'
		});

		const outside = await bff.execute({
			query: print(AddShiftMutation),
			variables: {
				scheduleId: id,
				input: {
					startsAt: '2026-12-21T08:00:00+01:00',
					endsAt: '2026-12-21T16:00:00+01:00',
					slots: [{ positionId: ANY_POSITION, count: 1 }]
				}
			},
			token: manager
		});
		expect(outside.errors?.[0].extensions).toMatchObject({
			field: 'startsAt',
			code: 'SHIFT_OUTSIDE_PERIOD'
		});

		const listed = await bff.execute({ query: print(SchedulesQuery), token: employee });
		expect((listed.data as { schedules: unknown[] }).schedules).toEqual([]);
		const created = await bff.execute({
			query: print(CreateScheduleMutation),
			variables: { input: { periodStart: '2026-12-14', periodEnd: '2026-12-20' } },
			token: employee
		});
		expect(created.errors?.[0].extensions).toMatchObject({ classification: 'FORBIDDEN' });
	});
});
