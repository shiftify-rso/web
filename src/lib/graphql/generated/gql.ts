/* eslint-disable */
import * as types from './graphql';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n\tfragment EmployeeFields on Employee {\n\t\tid\n\t\tname\n\t\temail\n\t\trole\n\t\tseniority\n\t\tcontractHoursPerWeek\n\t\tdepartmentIds\n\t\tskillIds\n\t}\n": typeof types.EmployeeFieldsFragmentDoc,
    "\n\tquery Employees($first: Int, $after: String) {\n\t\temployees(first: $first, after: $after) {\n\t\t\tedges {\n\t\t\t\tcursor\n\t\t\t\tnode {\n\t\t\t\t\t...EmployeeFields\n\t\t\t\t}\n\t\t\t}\n\t\t\tpageInfo {\n\t\t\t\thasNextPage\n\t\t\t\tendCursor\n\t\t\t}\n\t\t}\n\t}\n": typeof types.EmployeesDocument,
    "\n\tmutation CreateEmployee($input: CreateEmployeeInput!) {\n\t\tcreateEmployee(input: $input) {\n\t\t\t...EmployeeFields\n\t\t}\n\t}\n": typeof types.CreateEmployeeDocument,
    "\n\tfragment WeekFields on WeeklyAvailability {\n\t\temployeeId\n\t\tversion\n\t\tupdatedAt\n\t\tslots {\n\t\t\tday\n\t\t\tstart\n\t\t\tend\n\t\t\tkind\n\t\t}\n\t}\n": typeof types.WeekFieldsFragmentDoc,
    "\n\tquery MyAvailability {\n\t\tmyAvailability {\n\t\t\t...WeekFields\n\t\t}\n\t}\n": typeof types.MyAvailabilityDocument,
    "\n\tquery EmployeeAvailability($employeeId: ID!) {\n\t\temployee(id: $employeeId) {\n\t\t\tid\n\t\t\tname\n\t\t}\n\t\temployeeAvailability(employeeId: $employeeId) {\n\t\t\t...WeekFields\n\t\t}\n\t}\n": typeof types.EmployeeAvailabilityDocument,
    "\n\tmutation SetMyAvailability($slots: [AvailabilitySlotInput!]!, $expectedVersion: Int) {\n\t\tsetMyAvailability(slots: $slots, expectedVersion: $expectedVersion) {\n\t\t\t...WeekFields\n\t\t}\n\t}\n": typeof types.SetMyAvailabilityDocument,
};
const documents: Documents = {
    "\n\tfragment EmployeeFields on Employee {\n\t\tid\n\t\tname\n\t\temail\n\t\trole\n\t\tseniority\n\t\tcontractHoursPerWeek\n\t\tdepartmentIds\n\t\tskillIds\n\t}\n": types.EmployeeFieldsFragmentDoc,
    "\n\tquery Employees($first: Int, $after: String) {\n\t\temployees(first: $first, after: $after) {\n\t\t\tedges {\n\t\t\t\tcursor\n\t\t\t\tnode {\n\t\t\t\t\t...EmployeeFields\n\t\t\t\t}\n\t\t\t}\n\t\t\tpageInfo {\n\t\t\t\thasNextPage\n\t\t\t\tendCursor\n\t\t\t}\n\t\t}\n\t}\n": types.EmployeesDocument,
    "\n\tmutation CreateEmployee($input: CreateEmployeeInput!) {\n\t\tcreateEmployee(input: $input) {\n\t\t\t...EmployeeFields\n\t\t}\n\t}\n": types.CreateEmployeeDocument,
    "\n\tfragment WeekFields on WeeklyAvailability {\n\t\temployeeId\n\t\tversion\n\t\tupdatedAt\n\t\tslots {\n\t\t\tday\n\t\t\tstart\n\t\t\tend\n\t\t\tkind\n\t\t}\n\t}\n": types.WeekFieldsFragmentDoc,
    "\n\tquery MyAvailability {\n\t\tmyAvailability {\n\t\t\t...WeekFields\n\t\t}\n\t}\n": types.MyAvailabilityDocument,
    "\n\tquery EmployeeAvailability($employeeId: ID!) {\n\t\temployee(id: $employeeId) {\n\t\t\tid\n\t\t\tname\n\t\t}\n\t\temployeeAvailability(employeeId: $employeeId) {\n\t\t\t...WeekFields\n\t\t}\n\t}\n": types.EmployeeAvailabilityDocument,
    "\n\tmutation SetMyAvailability($slots: [AvailabilitySlotInput!]!, $expectedVersion: Int) {\n\t\tsetMyAvailability(slots: $slots, expectedVersion: $expectedVersion) {\n\t\t\t...WeekFields\n\t\t}\n\t}\n": types.SetMyAvailabilityDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tfragment EmployeeFields on Employee {\n\t\tid\n\t\tname\n\t\temail\n\t\trole\n\t\tseniority\n\t\tcontractHoursPerWeek\n\t\tdepartmentIds\n\t\tskillIds\n\t}\n"): (typeof documents)["\n\tfragment EmployeeFields on Employee {\n\t\tid\n\t\tname\n\t\temail\n\t\trole\n\t\tseniority\n\t\tcontractHoursPerWeek\n\t\tdepartmentIds\n\t\tskillIds\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tquery Employees($first: Int, $after: String) {\n\t\temployees(first: $first, after: $after) {\n\t\t\tedges {\n\t\t\t\tcursor\n\t\t\t\tnode {\n\t\t\t\t\t...EmployeeFields\n\t\t\t\t}\n\t\t\t}\n\t\t\tpageInfo {\n\t\t\t\thasNextPage\n\t\t\t\tendCursor\n\t\t\t}\n\t\t}\n\t}\n"): (typeof documents)["\n\tquery Employees($first: Int, $after: String) {\n\t\temployees(first: $first, after: $after) {\n\t\t\tedges {\n\t\t\t\tcursor\n\t\t\t\tnode {\n\t\t\t\t\t...EmployeeFields\n\t\t\t\t}\n\t\t\t}\n\t\t\tpageInfo {\n\t\t\t\thasNextPage\n\t\t\t\tendCursor\n\t\t\t}\n\t\t}\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tmutation CreateEmployee($input: CreateEmployeeInput!) {\n\t\tcreateEmployee(input: $input) {\n\t\t\t...EmployeeFields\n\t\t}\n\t}\n"): (typeof documents)["\n\tmutation CreateEmployee($input: CreateEmployeeInput!) {\n\t\tcreateEmployee(input: $input) {\n\t\t\t...EmployeeFields\n\t\t}\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tfragment WeekFields on WeeklyAvailability {\n\t\temployeeId\n\t\tversion\n\t\tupdatedAt\n\t\tslots {\n\t\t\tday\n\t\t\tstart\n\t\t\tend\n\t\t\tkind\n\t\t}\n\t}\n"): (typeof documents)["\n\tfragment WeekFields on WeeklyAvailability {\n\t\temployeeId\n\t\tversion\n\t\tupdatedAt\n\t\tslots {\n\t\t\tday\n\t\t\tstart\n\t\t\tend\n\t\t\tkind\n\t\t}\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tquery MyAvailability {\n\t\tmyAvailability {\n\t\t\t...WeekFields\n\t\t}\n\t}\n"): (typeof documents)["\n\tquery MyAvailability {\n\t\tmyAvailability {\n\t\t\t...WeekFields\n\t\t}\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tquery EmployeeAvailability($employeeId: ID!) {\n\t\temployee(id: $employeeId) {\n\t\t\tid\n\t\t\tname\n\t\t}\n\t\temployeeAvailability(employeeId: $employeeId) {\n\t\t\t...WeekFields\n\t\t}\n\t}\n"): (typeof documents)["\n\tquery EmployeeAvailability($employeeId: ID!) {\n\t\temployee(id: $employeeId) {\n\t\t\tid\n\t\t\tname\n\t\t}\n\t\temployeeAvailability(employeeId: $employeeId) {\n\t\t\t...WeekFields\n\t\t}\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tmutation SetMyAvailability($slots: [AvailabilitySlotInput!]!, $expectedVersion: Int) {\n\t\tsetMyAvailability(slots: $slots, expectedVersion: $expectedVersion) {\n\t\t\t...WeekFields\n\t\t}\n\t}\n"): (typeof documents)["\n\tmutation SetMyAvailability($slots: [AvailabilitySlotInput!]!, $expectedVersion: Int) {\n\t\tsetMyAvailability(slots: $slots, expectedVersion: $expectedVersion) {\n\t\t\t...WeekFields\n\t\t}\n\t}\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;