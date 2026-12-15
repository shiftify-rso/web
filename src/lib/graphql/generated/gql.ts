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
    "\n\tquery TeamAvailability($first: Int, $after: String) {\n\t\temployees(first: $first, after: $after) {\n\t\t\tedges {\n\t\t\t\tnode {\n\t\t\t\t\t...EmployeeFields\n\t\t\t\t\tavailability {\n\t\t\t\t\t\t...WeekFields\n\t\t\t\t\t}\n\t\t\t\t}\n\t\t\t}\n\t\t\tpageInfo {\n\t\t\t\thasNextPage\n\t\t\t\tendCursor\n\t\t\t}\n\t\t}\n\t}\n": typeof types.TeamAvailabilityDocument,
    "\n\tmutation SetMyAvailability($slots: [AvailabilitySlotInput!]!, $expectedVersion: Int) {\n\t\tsetMyAvailability(slots: $slots, expectedVersion: $expectedVersion) {\n\t\t\t...WeekFields\n\t\t}\n\t}\n": typeof types.SetMyAvailabilityDocument,
    "\n\tfragment ValidationFields on ScheduleValidation {\n\t\tstatus\n\t\tcanPublish\n\t\tvalidatedAt\n\t\tviolations {\n\t\t\truleId\n\t\t\truleType\n\t\t\thard\n\t\t\temployeeId\n\t\t\tshiftId\n\t\t\tmessage\n\t\t}\n\t}\n": typeof types.ValidationFieldsFragmentDoc,
    "\n\tfragment ScheduleFields on Schedule {\n\t\tid\n\t\tperiodStart\n\t\tperiodEnd\n\t\tstatus\n\t\tversion\n\t\tvalidation {\n\t\t\t...ValidationFields\n\t\t}\n\t}\n": typeof types.ScheduleFieldsFragmentDoc,
    "\n\tfragment ShiftFields on Shift {\n\t\tid\n\t\tstartsAt\n\t\tendsAt\n\t\tdepartmentId\n\t\tslots {\n\t\t\tpositionId\n\t\t\tcount\n\t\t}\n\t}\n": typeof types.ShiftFieldsFragmentDoc,
    "\n\tfragment AssignmentFields on Assignment {\n\t\tid\n\t\tshiftId\n\t\tpositionId\n\t\temployeeId\n\t\tlocked\n\t}\n": typeof types.AssignmentFieldsFragmentDoc,
    "\n\tquery Schedules {\n\t\tschedules {\n\t\t\t...ScheduleFields\n\t\t}\n\t}\n": typeof types.SchedulesDocument,
    "\n\tquery Schedule($id: ID!) {\n\t\tschedule(id: $id) {\n\t\t\t...ScheduleFields\n\t\t\tshifts {\n\t\t\t\t...ShiftFields\n\t\t\t}\n\t\t\tassignments {\n\t\t\t\t...AssignmentFields\n\t\t\t}\n\t\t}\n\t}\n": typeof types.ScheduleDocument,
    "\n\tmutation CreateSchedule($input: CreateScheduleInput!) {\n\t\tcreateSchedule(input: $input) {\n\t\t\t...ScheduleFields\n\t\t}\n\t}\n": typeof types.CreateScheduleDocument,
    "\n\tmutation AddShift($scheduleId: ID!, $input: ShiftInput!) {\n\t\taddShift(scheduleId: $scheduleId, input: $input) {\n\t\t\tshift {\n\t\t\t\t...ShiftFields\n\t\t\t}\n\t\t\tversion\n\t\t\tvalidation {\n\t\t\t\t...ValidationFields\n\t\t\t}\n\t\t}\n\t}\n": typeof types.AddShiftDocument,
    "\n\tmutation AssignEmployee($scheduleId: ID!, $shiftId: ID!, $positionId: ID!, $employeeId: ID!) {\n\t\tassignEmployee(\n\t\t\tscheduleId: $scheduleId\n\t\t\tshiftId: $shiftId\n\t\t\tpositionId: $positionId\n\t\t\temployeeId: $employeeId\n\t\t) {\n\t\t\tassignment {\n\t\t\t\t...AssignmentFields\n\t\t\t}\n\t\t\tversion\n\t\t\tvalidation {\n\t\t\t\t...ValidationFields\n\t\t\t}\n\t\t}\n\t}\n": typeof types.AssignEmployeeDocument,
    "\n\tmutation UnassignEmployee($scheduleId: ID!, $assignmentId: ID!) {\n\t\tunassignEmployee(scheduleId: $scheduleId, assignmentId: $assignmentId) {\n\t\t\tassignment {\n\t\t\t\t...AssignmentFields\n\t\t\t}\n\t\t\tversion\n\t\t\tvalidation {\n\t\t\t\t...ValidationFields\n\t\t\t}\n\t\t}\n\t}\n": typeof types.UnassignEmployeeDocument,
};
const documents: Documents = {
    "\n\tfragment EmployeeFields on Employee {\n\t\tid\n\t\tname\n\t\temail\n\t\trole\n\t\tseniority\n\t\tcontractHoursPerWeek\n\t\tdepartmentIds\n\t\tskillIds\n\t}\n": types.EmployeeFieldsFragmentDoc,
    "\n\tquery Employees($first: Int, $after: String) {\n\t\temployees(first: $first, after: $after) {\n\t\t\tedges {\n\t\t\t\tcursor\n\t\t\t\tnode {\n\t\t\t\t\t...EmployeeFields\n\t\t\t\t}\n\t\t\t}\n\t\t\tpageInfo {\n\t\t\t\thasNextPage\n\t\t\t\tendCursor\n\t\t\t}\n\t\t}\n\t}\n": types.EmployeesDocument,
    "\n\tmutation CreateEmployee($input: CreateEmployeeInput!) {\n\t\tcreateEmployee(input: $input) {\n\t\t\t...EmployeeFields\n\t\t}\n\t}\n": types.CreateEmployeeDocument,
    "\n\tfragment WeekFields on WeeklyAvailability {\n\t\temployeeId\n\t\tversion\n\t\tupdatedAt\n\t\tslots {\n\t\t\tday\n\t\t\tstart\n\t\t\tend\n\t\t\tkind\n\t\t}\n\t}\n": types.WeekFieldsFragmentDoc,
    "\n\tquery MyAvailability {\n\t\tmyAvailability {\n\t\t\t...WeekFields\n\t\t}\n\t}\n": types.MyAvailabilityDocument,
    "\n\tquery EmployeeAvailability($employeeId: ID!) {\n\t\temployee(id: $employeeId) {\n\t\t\tid\n\t\t\tname\n\t\t}\n\t\temployeeAvailability(employeeId: $employeeId) {\n\t\t\t...WeekFields\n\t\t}\n\t}\n": types.EmployeeAvailabilityDocument,
    "\n\tquery TeamAvailability($first: Int, $after: String) {\n\t\temployees(first: $first, after: $after) {\n\t\t\tedges {\n\t\t\t\tnode {\n\t\t\t\t\t...EmployeeFields\n\t\t\t\t\tavailability {\n\t\t\t\t\t\t...WeekFields\n\t\t\t\t\t}\n\t\t\t\t}\n\t\t\t}\n\t\t\tpageInfo {\n\t\t\t\thasNextPage\n\t\t\t\tendCursor\n\t\t\t}\n\t\t}\n\t}\n": types.TeamAvailabilityDocument,
    "\n\tmutation SetMyAvailability($slots: [AvailabilitySlotInput!]!, $expectedVersion: Int) {\n\t\tsetMyAvailability(slots: $slots, expectedVersion: $expectedVersion) {\n\t\t\t...WeekFields\n\t\t}\n\t}\n": types.SetMyAvailabilityDocument,
    "\n\tfragment ValidationFields on ScheduleValidation {\n\t\tstatus\n\t\tcanPublish\n\t\tvalidatedAt\n\t\tviolations {\n\t\t\truleId\n\t\t\truleType\n\t\t\thard\n\t\t\temployeeId\n\t\t\tshiftId\n\t\t\tmessage\n\t\t}\n\t}\n": types.ValidationFieldsFragmentDoc,
    "\n\tfragment ScheduleFields on Schedule {\n\t\tid\n\t\tperiodStart\n\t\tperiodEnd\n\t\tstatus\n\t\tversion\n\t\tvalidation {\n\t\t\t...ValidationFields\n\t\t}\n\t}\n": types.ScheduleFieldsFragmentDoc,
    "\n\tfragment ShiftFields on Shift {\n\t\tid\n\t\tstartsAt\n\t\tendsAt\n\t\tdepartmentId\n\t\tslots {\n\t\t\tpositionId\n\t\t\tcount\n\t\t}\n\t}\n": types.ShiftFieldsFragmentDoc,
    "\n\tfragment AssignmentFields on Assignment {\n\t\tid\n\t\tshiftId\n\t\tpositionId\n\t\temployeeId\n\t\tlocked\n\t}\n": types.AssignmentFieldsFragmentDoc,
    "\n\tquery Schedules {\n\t\tschedules {\n\t\t\t...ScheduleFields\n\t\t}\n\t}\n": types.SchedulesDocument,
    "\n\tquery Schedule($id: ID!) {\n\t\tschedule(id: $id) {\n\t\t\t...ScheduleFields\n\t\t\tshifts {\n\t\t\t\t...ShiftFields\n\t\t\t}\n\t\t\tassignments {\n\t\t\t\t...AssignmentFields\n\t\t\t}\n\t\t}\n\t}\n": types.ScheduleDocument,
    "\n\tmutation CreateSchedule($input: CreateScheduleInput!) {\n\t\tcreateSchedule(input: $input) {\n\t\t\t...ScheduleFields\n\t\t}\n\t}\n": types.CreateScheduleDocument,
    "\n\tmutation AddShift($scheduleId: ID!, $input: ShiftInput!) {\n\t\taddShift(scheduleId: $scheduleId, input: $input) {\n\t\t\tshift {\n\t\t\t\t...ShiftFields\n\t\t\t}\n\t\t\tversion\n\t\t\tvalidation {\n\t\t\t\t...ValidationFields\n\t\t\t}\n\t\t}\n\t}\n": types.AddShiftDocument,
    "\n\tmutation AssignEmployee($scheduleId: ID!, $shiftId: ID!, $positionId: ID!, $employeeId: ID!) {\n\t\tassignEmployee(\n\t\t\tscheduleId: $scheduleId\n\t\t\tshiftId: $shiftId\n\t\t\tpositionId: $positionId\n\t\t\temployeeId: $employeeId\n\t\t) {\n\t\t\tassignment {\n\t\t\t\t...AssignmentFields\n\t\t\t}\n\t\t\tversion\n\t\t\tvalidation {\n\t\t\t\t...ValidationFields\n\t\t\t}\n\t\t}\n\t}\n": types.AssignEmployeeDocument,
    "\n\tmutation UnassignEmployee($scheduleId: ID!, $assignmentId: ID!) {\n\t\tunassignEmployee(scheduleId: $scheduleId, assignmentId: $assignmentId) {\n\t\t\tassignment {\n\t\t\t\t...AssignmentFields\n\t\t\t}\n\t\t\tversion\n\t\t\tvalidation {\n\t\t\t\t...ValidationFields\n\t\t\t}\n\t\t}\n\t}\n": types.UnassignEmployeeDocument,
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
export function graphql(source: "\n\tquery TeamAvailability($first: Int, $after: String) {\n\t\temployees(first: $first, after: $after) {\n\t\t\tedges {\n\t\t\t\tnode {\n\t\t\t\t\t...EmployeeFields\n\t\t\t\t\tavailability {\n\t\t\t\t\t\t...WeekFields\n\t\t\t\t\t}\n\t\t\t\t}\n\t\t\t}\n\t\t\tpageInfo {\n\t\t\t\thasNextPage\n\t\t\t\tendCursor\n\t\t\t}\n\t\t}\n\t}\n"): (typeof documents)["\n\tquery TeamAvailability($first: Int, $after: String) {\n\t\temployees(first: $first, after: $after) {\n\t\t\tedges {\n\t\t\t\tnode {\n\t\t\t\t\t...EmployeeFields\n\t\t\t\t\tavailability {\n\t\t\t\t\t\t...WeekFields\n\t\t\t\t\t}\n\t\t\t\t}\n\t\t\t}\n\t\t\tpageInfo {\n\t\t\t\thasNextPage\n\t\t\t\tendCursor\n\t\t\t}\n\t\t}\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tmutation SetMyAvailability($slots: [AvailabilitySlotInput!]!, $expectedVersion: Int) {\n\t\tsetMyAvailability(slots: $slots, expectedVersion: $expectedVersion) {\n\t\t\t...WeekFields\n\t\t}\n\t}\n"): (typeof documents)["\n\tmutation SetMyAvailability($slots: [AvailabilitySlotInput!]!, $expectedVersion: Int) {\n\t\tsetMyAvailability(slots: $slots, expectedVersion: $expectedVersion) {\n\t\t\t...WeekFields\n\t\t}\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tfragment ValidationFields on ScheduleValidation {\n\t\tstatus\n\t\tcanPublish\n\t\tvalidatedAt\n\t\tviolations {\n\t\t\truleId\n\t\t\truleType\n\t\t\thard\n\t\t\temployeeId\n\t\t\tshiftId\n\t\t\tmessage\n\t\t}\n\t}\n"): (typeof documents)["\n\tfragment ValidationFields on ScheduleValidation {\n\t\tstatus\n\t\tcanPublish\n\t\tvalidatedAt\n\t\tviolations {\n\t\t\truleId\n\t\t\truleType\n\t\t\thard\n\t\t\temployeeId\n\t\t\tshiftId\n\t\t\tmessage\n\t\t}\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tfragment ScheduleFields on Schedule {\n\t\tid\n\t\tperiodStart\n\t\tperiodEnd\n\t\tstatus\n\t\tversion\n\t\tvalidation {\n\t\t\t...ValidationFields\n\t\t}\n\t}\n"): (typeof documents)["\n\tfragment ScheduleFields on Schedule {\n\t\tid\n\t\tperiodStart\n\t\tperiodEnd\n\t\tstatus\n\t\tversion\n\t\tvalidation {\n\t\t\t...ValidationFields\n\t\t}\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tfragment ShiftFields on Shift {\n\t\tid\n\t\tstartsAt\n\t\tendsAt\n\t\tdepartmentId\n\t\tslots {\n\t\t\tpositionId\n\t\t\tcount\n\t\t}\n\t}\n"): (typeof documents)["\n\tfragment ShiftFields on Shift {\n\t\tid\n\t\tstartsAt\n\t\tendsAt\n\t\tdepartmentId\n\t\tslots {\n\t\t\tpositionId\n\t\t\tcount\n\t\t}\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tfragment AssignmentFields on Assignment {\n\t\tid\n\t\tshiftId\n\t\tpositionId\n\t\temployeeId\n\t\tlocked\n\t}\n"): (typeof documents)["\n\tfragment AssignmentFields on Assignment {\n\t\tid\n\t\tshiftId\n\t\tpositionId\n\t\temployeeId\n\t\tlocked\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tquery Schedules {\n\t\tschedules {\n\t\t\t...ScheduleFields\n\t\t}\n\t}\n"): (typeof documents)["\n\tquery Schedules {\n\t\tschedules {\n\t\t\t...ScheduleFields\n\t\t}\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tquery Schedule($id: ID!) {\n\t\tschedule(id: $id) {\n\t\t\t...ScheduleFields\n\t\t\tshifts {\n\t\t\t\t...ShiftFields\n\t\t\t}\n\t\t\tassignments {\n\t\t\t\t...AssignmentFields\n\t\t\t}\n\t\t}\n\t}\n"): (typeof documents)["\n\tquery Schedule($id: ID!) {\n\t\tschedule(id: $id) {\n\t\t\t...ScheduleFields\n\t\t\tshifts {\n\t\t\t\t...ShiftFields\n\t\t\t}\n\t\t\tassignments {\n\t\t\t\t...AssignmentFields\n\t\t\t}\n\t\t}\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tmutation CreateSchedule($input: CreateScheduleInput!) {\n\t\tcreateSchedule(input: $input) {\n\t\t\t...ScheduleFields\n\t\t}\n\t}\n"): (typeof documents)["\n\tmutation CreateSchedule($input: CreateScheduleInput!) {\n\t\tcreateSchedule(input: $input) {\n\t\t\t...ScheduleFields\n\t\t}\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tmutation AddShift($scheduleId: ID!, $input: ShiftInput!) {\n\t\taddShift(scheduleId: $scheduleId, input: $input) {\n\t\t\tshift {\n\t\t\t\t...ShiftFields\n\t\t\t}\n\t\t\tversion\n\t\t\tvalidation {\n\t\t\t\t...ValidationFields\n\t\t\t}\n\t\t}\n\t}\n"): (typeof documents)["\n\tmutation AddShift($scheduleId: ID!, $input: ShiftInput!) {\n\t\taddShift(scheduleId: $scheduleId, input: $input) {\n\t\t\tshift {\n\t\t\t\t...ShiftFields\n\t\t\t}\n\t\t\tversion\n\t\t\tvalidation {\n\t\t\t\t...ValidationFields\n\t\t\t}\n\t\t}\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tmutation AssignEmployee($scheduleId: ID!, $shiftId: ID!, $positionId: ID!, $employeeId: ID!) {\n\t\tassignEmployee(\n\t\t\tscheduleId: $scheduleId\n\t\t\tshiftId: $shiftId\n\t\t\tpositionId: $positionId\n\t\t\temployeeId: $employeeId\n\t\t) {\n\t\t\tassignment {\n\t\t\t\t...AssignmentFields\n\t\t\t}\n\t\t\tversion\n\t\t\tvalidation {\n\t\t\t\t...ValidationFields\n\t\t\t}\n\t\t}\n\t}\n"): (typeof documents)["\n\tmutation AssignEmployee($scheduleId: ID!, $shiftId: ID!, $positionId: ID!, $employeeId: ID!) {\n\t\tassignEmployee(\n\t\t\tscheduleId: $scheduleId\n\t\t\tshiftId: $shiftId\n\t\t\tpositionId: $positionId\n\t\t\temployeeId: $employeeId\n\t\t) {\n\t\t\tassignment {\n\t\t\t\t...AssignmentFields\n\t\t\t}\n\t\t\tversion\n\t\t\tvalidation {\n\t\t\t\t...ValidationFields\n\t\t\t}\n\t\t}\n\t}\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n\tmutation UnassignEmployee($scheduleId: ID!, $assignmentId: ID!) {\n\t\tunassignEmployee(scheduleId: $scheduleId, assignmentId: $assignmentId) {\n\t\t\tassignment {\n\t\t\t\t...AssignmentFields\n\t\t\t}\n\t\t\tversion\n\t\t\tvalidation {\n\t\t\t\t...ValidationFields\n\t\t\t}\n\t\t}\n\t}\n"): (typeof documents)["\n\tmutation UnassignEmployee($scheduleId: ID!, $assignmentId: ID!) {\n\t\tunassignEmployee(scheduleId: $scheduleId, assignmentId: $assignmentId) {\n\t\t\tassignment {\n\t\t\t\t...AssignmentFields\n\t\t\t}\n\t\t\tversion\n\t\t\tvalidation {\n\t\t\t\t...ValidationFields\n\t\t\t}\n\t\t}\n\t}\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;