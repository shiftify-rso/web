import { graphql } from './generated';

export const EmployeeFields = graphql(`
	fragment EmployeeFields on Employee {
		id
		name
		email
		role
		seniority
		contractHoursPerWeek
		departmentIds
		skillIds
	}
`);

export const EmployeesQuery = graphql(`
	query Employees($first: Int, $after: String) {
		employees(first: $first, after: $after) {
			edges {
				cursor
				node {
					...EmployeeFields
				}
			}
			pageInfo {
				hasNextPage
				endCursor
			}
		}
	}
`);

export const CreateEmployeeMutation = graphql(`
	mutation CreateEmployee($input: CreateEmployeeInput!) {
		createEmployee(input: $input) {
			...EmployeeFields
		}
	}
`);

export const WeekFields = graphql(`
	fragment WeekFields on WeeklyAvailability {
		employeeId
		version
		updatedAt
		slots {
			day
			start
			end
			kind
		}
	}
`);

export const MyAvailabilityQuery = graphql(`
	query MyAvailability {
		myAvailability {
			...WeekFields
		}
	}
`);

export const EmployeeAvailabilityQuery = graphql(`
	query EmployeeAvailability($employeeId: ID!) {
		employee(id: $employeeId) {
			id
			name
		}
		employeeAvailability(employeeId: $employeeId) {
			...WeekFields
		}
	}
`);

export const TeamAvailabilityQuery = graphql(`
	query TeamAvailability($first: Int, $after: String) {
		employees(first: $first, after: $after) {
			edges {
				node {
					...EmployeeFields
					availability {
						...WeekFields
					}
				}
			}
			pageInfo {
				hasNextPage
				endCursor
			}
		}
	}
`);

export const SetMyAvailabilityMutation = graphql(`
	mutation SetMyAvailability($slots: [AvailabilitySlotInput!]!, $expectedVersion: Int) {
		setMyAvailability(slots: $slots, expectedVersion: $expectedVersion) {
			...WeekFields
		}
	}
`);

export const ValidationFields = graphql(`
	fragment ValidationFields on ScheduleValidation {
		status
		canPublish
		validatedAt
		violations {
			ruleId
			ruleType
			hard
			employeeId
			shiftId
			message
		}
	}
`);

export const ScheduleFields = graphql(`
	fragment ScheduleFields on Schedule {
		id
		periodStart
		periodEnd
		status
		version
		validation {
			...ValidationFields
		}
	}
`);

export const ShiftFields = graphql(`
	fragment ShiftFields on Shift {
		id
		startsAt
		endsAt
		departmentId
		slots {
			positionId
			count
		}
	}
`);

export const AssignmentFields = graphql(`
	fragment AssignmentFields on Assignment {
		id
		shiftId
		positionId
		employeeId
		locked
	}
`);

export const SchedulesQuery = graphql(`
	query Schedules {
		schedules {
			...ScheduleFields
		}
	}
`);

export const ScheduleQuery = graphql(`
	query Schedule($id: ID!) {
		schedule(id: $id) {
			...ScheduleFields
			shifts {
				...ShiftFields
			}
			assignments {
				...AssignmentFields
			}
		}
	}
`);

export const CreateScheduleMutation = graphql(`
	mutation CreateSchedule($input: CreateScheduleInput!) {
		createSchedule(input: $input) {
			...ScheduleFields
		}
	}
`);

export const AddShiftMutation = graphql(`
	mutation AddShift($scheduleId: ID!, $input: ShiftInput!) {
		addShift(scheduleId: $scheduleId, input: $input) {
			shift {
				...ShiftFields
			}
			version
			validation {
				...ValidationFields
			}
		}
	}
`);

export const AssignEmployeeMutation = graphql(`
	mutation AssignEmployee($scheduleId: ID!, $shiftId: ID!, $positionId: ID!, $employeeId: ID!) {
		assignEmployee(
			scheduleId: $scheduleId
			shiftId: $shiftId
			positionId: $positionId
			employeeId: $employeeId
		) {
			assignment {
				...AssignmentFields
			}
			version
			validation {
				...ValidationFields
			}
		}
	}
`);

export const UnassignEmployeeMutation = graphql(`
	mutation UnassignEmployee($scheduleId: ID!, $assignmentId: ID!) {
		unassignEmployee(scheduleId: $scheduleId, assignmentId: $assignmentId) {
			assignment {
				...AssignmentFields
			}
			version
			validation {
				...ValidationFields
			}
		}
	}
`);
