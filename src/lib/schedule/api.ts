import type { AppConfig } from '#lib/config.js';
import { auth } from '#lib/auth/auth.svelte.js';

export interface Schedule {
	id: string;
	department_ids: string[];
	period_start: string;
	period_end: string;
	status: 'draft' | 'published';
	version: number;
	validation_status: 'unavailable' | 'valid' | 'violations';
	validation_violations?: Violation[];
	can_publish?: boolean;
	validated_at?: string | null;
}

export interface Shift {
	id: string;
	schedule_id: string;
	starts_at: string;
	ends_at: string;
	slots: { position_id: string; count: number }[];
}

export interface Assignment {
	id: string;
	schedule_id: string;
	shift_id: string;
	position_id: string;
	employee_id: string;
	locked: boolean;
}

export interface Violation {
	rule_id: string;
	hard: boolean;
	employee_id: string | null;
	shift_id: string | null;
	message: string;
	source: string;
}

export interface AssignmentChange {
	assignment: Assignment;
	validation: {
		status: Schedule['validation_status'];
		can_publish: boolean;
		violations: Violation[];
		validated_at: string | null;
	};
}

function fromWireSchedule(schedule: Schedule): Schedule {
	return {
		...schedule,
		validation_violations: schedule.validation_violations ?? [],
		can_publish: schedule.can_publish ?? false,
		validated_at: schedule.validated_at ?? null
	};
}

const STORAGE_KEY = 'shiftify.mock-schedule.v1';

interface MockState {
	schedules: Schedule[];
	shifts: Shift[];
	assignments: Assignment[];
}

function emptyMock(): MockState {
	return { schedules: [], shifts: [], assignments: [] };
}

function mockState(): MockState {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (raw) return JSON.parse(raw) as MockState;
	} catch {
		// A blocked or stale localStorage should not stop the planner from opening.
	}
	return emptyMock();
}

function saveMock(state: MockState) {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
	} catch {
		// Keep the current operation usable for this page session.
	}
}

function mockValidation(): Schedule['validation_violations'] {
	return [];
}

function stampValidation(schedule: Schedule) {
	schedule.validation_status = 'unavailable';
	schedule.validation_violations = mockValidation();
	schedule.can_publish = false;
	schedule.validated_at = null;
	schedule.version += 1;
}

export function scheduleApi(config: AppConfig) {
	const useMock =
		config.mock ||
		(new URL(config.scheduleUrl).origin === window.location.origin &&
			!window.location.pathname.startsWith('/api/schedule'));
	async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
		const token = auth.accessToken;
		if (!token) throw new Error('Your session expired. Sign in again.');
		const response = await fetch(`${config.scheduleUrl}/v1${path}`, {
			...init,
			headers: {
				authorization: `Bearer ${token}`,
				...(init.body ? { 'content-type': 'application/json' } : {}),
				...init.headers
			}
		});
		if (!response.ok) {
			let detail = `Schedule request failed (${response.status}).`;
			try {
				const problem = (await response.json()) as { detail?: string; title?: string };
				detail = problem.detail ?? problem.title ?? detail;
			} catch {
				// Use the status message when the gateway did not return problem+json.
			}
			throw new Error(detail);
		}
		if (response.status === 204) return undefined as T;
		return (await response.json()) as T;
	}

	function updateSchedule(state: MockState, id: string) {
		const schedule = state.schedules.find((item) => item.id === id);
		if (!schedule) throw new Error('Schedule not found.');
		stampValidation(schedule);
		return schedule;
	}

	return {
		async listSchedules(): Promise<Schedule[]> {
			if (useMock) return mockState().schedules.map(fromWireSchedule);
			return (await request<Schedule[]>('/schedules')).map(fromWireSchedule);
		},
		async getSchedule(id: string): Promise<Schedule> {
			if (!useMock) return fromWireSchedule(await request<Schedule>(`/schedules/${id}`));
			const schedule = mockState().schedules.find((item) => item.id === id);
			if (!schedule) throw new Error('Schedule not found.');
			return fromWireSchedule(schedule);
		},
		async listShifts(scheduleId: string): Promise<Shift[]> {
			if (!useMock) return request<Shift[]>(`/schedules/${scheduleId}/shifts`);
			return mockState().shifts.filter((shift) => shift.schedule_id === scheduleId);
		},
		async listAssignments(scheduleId: string): Promise<Assignment[]> {
			if (!useMock) return request<Assignment[]>(`/schedules/${scheduleId}/assignments`);
			return mockState().assignments.filter((assignment) => assignment.schedule_id === scheduleId);
		},
		async createSchedule(periodStart: string, periodEnd: string): Promise<Schedule> {
			if (!useMock) {
				return fromWireSchedule(
					await request<Schedule>('/schedules', {
						method: 'POST',
						body: JSON.stringify({
							period_start: periodStart,
							period_end: periodEnd,
							department_ids: []
						})
					})
				);
			}
			const state = mockState();
			const schedule: Schedule = {
				id: crypto.randomUUID(),
				department_ids: [],
				period_start: periodStart,
				period_end: periodEnd,
				status: 'draft',
				version: 1,
				validation_status: 'unavailable',
				validation_violations: [],
				can_publish: false,
				validated_at: null
			};
			state.schedules = [schedule, ...state.schedules];
			saveMock(state);
			return schedule;
		},
		async addShift(
			scheduleId: string,
			startsAt: string,
			endsAt: string,
			people: number
		): Promise<Shift> {
			if (!useMock) {
				const positionId = crypto.randomUUID();
				return request<Shift>(`/schedules/${scheduleId}/shifts`, {
					method: 'POST',
					body: JSON.stringify({
						starts_at: startsAt,
						ends_at: endsAt,
						slots: [{ position_id: positionId, count: people }]
					})
				});
			}
			const state = mockState();
			const schedule = state.schedules.find((item) => item.id === scheduleId);
			if (!schedule) throw new Error('Schedule not found.');
			const shift: Shift = {
				id: crypto.randomUUID(),
				schedule_id: scheduleId,
				starts_at: startsAt,
				ends_at: endsAt,
				slots: [{ position_id: crypto.randomUUID(), count: people }]
			};
			state.shifts.push(shift);
			updateSchedule(state, scheduleId);
			saveMock(state);
			return shift;
		},
		async assign(
			scheduleId: string,
			shiftId: string,
			positionId: string,
			employeeId: string
		): Promise<AssignmentChange> {
			if (!useMock) {
				return request<AssignmentChange>(`/schedules/${scheduleId}/shifts/${shiftId}/assignments`, {
					method: 'POST',
					body: JSON.stringify({ position_id: positionId, employee_id: employeeId })
				});
			}
			const state = mockState();
			const shift = state.shifts.find((item) => item.id === shiftId);
			const positionSlot = shift?.slots.find((item) => item.position_id === positionId);
			if (
				!positionSlot ||
				state.assignments.filter(
					(item) => item.shift_id === shiftId && item.position_id === positionId
				).length >= positionSlot.count
			) {
				throw new Error('All places for this shift are filled.');
			}
			if (
				state.assignments.some(
					(item) => item.shift_id === shiftId && item.employee_id === employeeId
				)
			) {
				throw new Error('This employee is already assigned to the shift.');
			}
			const schedule = updateSchedule(state, scheduleId);
			const assignment: Assignment = {
				id: crypto.randomUUID(),
				schedule_id: scheduleId,
				shift_id: shiftId,
				position_id: positionId,
				employee_id: employeeId,
				locked: false
			};
			state.assignments.push(assignment);
			saveMock(state);
			return {
				assignment,
				validation: {
					status: schedule.validation_status,
					can_publish: false,
					violations: [],
					validated_at: schedule.validated_at ?? null
				}
			};
		},
		async removeAssignment(scheduleId: string, assignmentId: string): Promise<AssignmentChange> {
			if (!useMock) {
				return request<AssignmentChange>(`/schedules/${scheduleId}/assignments/${assignmentId}`, {
					method: 'DELETE'
				});
			}
			const state = mockState();
			const removed = state.assignments.find((item) => item.id === assignmentId);
			if (!removed) throw new Error('Assignment not found.');
			state.assignments = state.assignments.filter((item) => item.id !== assignmentId);
			const schedule = updateSchedule(state, scheduleId);
			saveMock(state);
			return {
				assignment: removed,
				validation: {
					status: schedule.validation_status,
					can_publish: false,
					violations: [],
					validated_at: schedule.validated_at ?? null
				}
			};
		}
	};
}
