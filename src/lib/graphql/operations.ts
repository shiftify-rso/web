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
