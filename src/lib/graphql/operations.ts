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

export const SetMyAvailabilityMutation = graphql(`
	mutation SetMyAvailability($slots: [AvailabilitySlotInput!]!, $expectedVersion: Int) {
		setMyAvailability(slots: $slots, expectedVersion: $expectedVersion) {
			...WeekFields
		}
	}
`);
