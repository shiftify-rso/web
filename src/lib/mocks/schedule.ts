/**
 * Schedule part of the mock bff: drafts, shifts and assignments with schedule's checks (period, slots, one employee
 * per shift) and a small stand-in for rules' default checks (40 h a week, 12 h rest, saved availability).
 */
import { GraphQLError } from 'graphql';
import type {
	AssignmentFieldsFragment,
	ScheduleFieldsFragment,
	ShiftFieldsFragment,
	ValidationFieldsFragment,
	WeekFieldsFragment,
	CreateScheduleInput,
	ShiftInput
} from '#lib/graphql/generated/graphql.js';
import { addDays, availabilityFit, inZone, mondayOf } from '#lib/schedule/planner.js';

export interface MockSchedule extends ScheduleFieldsFragment {
	departmentIds: string[];
	publishedAt: string | null;
	shifts: ShiftFieldsFragment[];
	assignments: AssignmentFieldsFragment[];
}

type Violation = ValidationFieldsFragment['violations'][number];

function invalid(message: string, field: string | null, code: string): never {
	throw new GraphQLError(message, {
		extensions: { classification: 'BAD_REQUEST', code, ...(field ? { field } : {}) }
	});
}

function notFound(code: string): never {
	throw new GraphQLError('Not found in your organization.', {
		extensions: { classification: 'NOT_FOUND', code }
	});
}

const HOUR = 3_600_000;

/** The default rules (rules' README): hard 40 h a week, hard 12 h rest, hard unavailable, soft prefer-not. */
export function mockValidation(
	schedule: Pick<MockSchedule, 'shifts' | 'assignments'>,
	weekOf: (employeeId: string) => WeekFieldsFragment | undefined
): ValidationFieldsFragment {
	const violations: Violation[] = [];
	const byId = new Map(schedule.shifts.map((shift) => [shift.id, shift]));
	const employees = [...new Set(schedule.assignments.map((a) => a.employeeId))];
	const add = (
		ruleType: string,
		hard: boolean,
		employeeId: string,
		shiftId: string,
		message: string
	) =>
		violations.push({
			ruleId: `default:${ruleType}`,
			ruleType,
			hard,
			employeeId,
			shiftId,
			message
		});
	for (const employeeId of employees) {
		const own = schedule.assignments
			.filter((a) => a.employeeId === employeeId)
			.map((a) => byId.get(a.shiftId))
			.filter((shift): shift is ShiftFieldsFragment => !!shift)
			.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
		const weeks = new Map<string, { hours: number; last: string }>();
		let latestEnd: number | null = null;
		for (const shift of own) {
			const start = Date.parse(shift.startsAt);
			const end = Date.parse(shift.endsAt);
			const monday = mondayOf(inZone(shift.startsAt).date);
			const total = weeks.get(monday) ?? { hours: 0, last: shift.id };
			weeks.set(monday, { hours: total.hours + (end - start) / HOUR, last: shift.id });
			if (latestEnd !== null && start < latestEnd) {
				add(
					'min_rest_between_shifts',
					true,
					employeeId,
					shift.id,
					'overlaps another shift of the same employee'
				);
			} else if (latestEnd !== null && start - latestEnd < 12 * HOUR) {
				const rest = ((start - latestEnd) / HOUR).toFixed(1);
				add(
					'min_rest_between_shifts',
					true,
					employeeId,
					shift.id,
					`only ${rest} h of rest before this shift; at least 12 h needed`
				);
			}
			latestEnd = Math.max(latestEnd ?? end, end);
			const fit = availabilityFit(weekOf(employeeId), shift.startsAt, shift.endsAt);
			if (fit === 'unavailable') {
				add(
					'respect_unavailability',
					true,
					employeeId,
					shift.id,
					'overlaps time the employee marked unavailable'
				);
			} else if (fit === 'prefer not') {
				add(
					'respect_preferences',
					false,
					employeeId,
					shift.id,
					'overlaps time the employee would rather not work'
				);
			}
		}
		for (const [monday, { hours, last }] of weeks) {
			if (hours > 40) {
				add(
					'max_hours_per_week',
					true,
					employeeId,
					last,
					`${hours.toFixed(1)} h in the week of ${monday} exceeds 40 h`
				);
			}
		}
	}
	return {
		status: violations.length ? 'VIOLATIONS' : 'VALID',
		canPublish: !violations.some((v) => v.hard),
		violations,
		validatedAt: new Date().toISOString()
	};
}

export function createSchedule(input: CreateScheduleInput): MockSchedule {
	const date = /^\d{4}-\d{2}-\d{2}$/;
	if (!date.test(input.periodStart))
		invalid('periodStart must be a date.', 'periodStart', 'FIELD_REQUIRED');
	if (!date.test(input.periodEnd))
		invalid('periodEnd must be a date.', 'periodEnd', 'FIELD_REQUIRED');
	if (input.periodEnd < input.periodStart || input.periodEnd > addDays(input.periodStart, 62)) {
		invalid(
			'The period must end on or after its start and last at most 63 days.',
			'periodEnd',
			'INVALID_PERIOD'
		);
	}
	return {
		id: crypto.randomUUID(),
		departmentIds: (input.departmentIds ?? []).map(String),
		periodStart: input.periodStart,
		periodEnd: input.periodEnd,
		status: 'DRAFT',
		version: 1,
		publishedAt: null,
		validation: {
			status: 'VALID',
			canPublish: true,
			violations: [],
			validatedAt: new Date().toISOString()
		},
		shifts: [],
		assignments: []
	};
}

export function addShift(schedule: MockSchedule, input: ShiftInput): ShiftFieldsFragment {
	requireDraft(schedule);
	const start = Date.parse(input.startsAt);
	const end = Date.parse(input.endsAt);
	if (Number.isNaN(start)) invalid('startsAt must be a date-time.', 'startsAt', 'FIELD_REQUIRED');
	if (Number.isNaN(end) || end <= start || end - start > 24 * HOUR) {
		invalid(
			'A shift must end after it starts and last at most 24 hours.',
			'endsAt',
			'INVALID_SHIFT_TIME'
		);
	}
	const day = inZone(input.startsAt).date;
	if (day < schedule.periodStart || day > schedule.periodEnd) {
		invalid('A shift must start within the schedule period.', 'startsAt', 'SHIFT_OUTSIDE_PERIOD');
	}
	if (input.slots.length === 0)
		invalid('A shift needs at least one slot.', 'slots', 'INVALID_SLOTS');
	input.slots.forEach((slot, i) => {
		if (slot.count < 1 || slot.count > 50) {
			invalid('count must be from 1 to 50.', `slots[${i}].count`, 'INVALID_SLOTS');
		}
	});
	const shift: ShiftFieldsFragment = {
		id: crypto.randomUUID(),
		startsAt: input.startsAt,
		endsAt: input.endsAt,
		departmentId: input.departmentId == null ? null : String(input.departmentId),
		slots: input.slots.map((slot) => ({ positionId: String(slot.positionId), count: slot.count }))
	};
	schedule.shifts.push(shift);
	schedule.version += 1;
	return shift;
}

export function assign(
	schedule: MockSchedule,
	shiftId: string,
	positionId: string,
	employeeId: string
): AssignmentFieldsFragment {
	requireDraft(schedule);
	const shift = schedule.shifts.find((s) => s.id === shiftId) ?? notFound('SHIFT_NOT_FOUND');
	const slot = shift.slots.find((s) => s.positionId === positionId);
	if (!slot)
		invalid('This shift has no slot for the position.', 'positionId', 'POSITION_NOT_ON_SHIFT');
	const onShift = schedule.assignments.filter((a) => a.shiftId === shiftId);
	if (onShift.filter((a) => a.positionId === positionId).length >= slot.count) {
		invalid('Every slot for this position on the shift is taken.', null, 'SLOTS_FULL');
	}
	if (onShift.some((a) => a.employeeId === employeeId)) {
		invalid('The employee is already on this shift.', null, 'ALREADY_ASSIGNED');
	}
	const assignment: AssignmentFieldsFragment = {
		id: crypto.randomUUID(),
		shiftId,
		positionId,
		employeeId,
		locked: false
	};
	schedule.assignments.push(assignment);
	schedule.version += 1;
	return assignment;
}

export function unassign(schedule: MockSchedule, assignmentId: string): AssignmentFieldsFragment {
	requireDraft(schedule);
	const removed =
		schedule.assignments.find((a) => a.id === assignmentId) ?? notFound('ASSIGNMENT_NOT_FOUND');
	schedule.assignments = schedule.assignments.filter((a) => a.id !== assignmentId);
	schedule.version += 1;
	return removed;
}

function requireDraft(schedule: MockSchedule) {
	if (schedule.status !== 'DRAFT') invalid('Only drafts can be edited for now.', null, 'NOT_DRAFT');
}

export function scheduleNotFound(): never {
	return notFound('SCHEDULE_NOT_FOUND');
}
