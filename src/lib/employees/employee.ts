import type { CreateEmployeeInput, Role, Seniority } from '#lib/graphql/generated/graphql.js';

export const ROLE_OPTIONS: { value: Role; label: string; hint: string }[] = [
	{ value: 'EMPLOYEE', label: 'Employee', hint: 'Sees published schedules, sets availability' },
	{ value: 'MANAGER', label: 'Manager', hint: 'Edits and publishes schedules, approves requests' },
	{ value: 'ADMIN', label: 'Admin', hint: 'Manages people, departments and rules' }
];

export const SENIORITY_OPTIONS: { value: Seniority; label: string }[] = [
	{ value: 'INTERN', label: 'Intern' },
	{ value: 'JUNIOR', label: 'Junior' },
	{ value: 'MID', label: 'Mid' },
	{ value: 'SENIOR', label: 'Senior' }
];

export const roleLabel = (r: Role) => ROLE_OPTIONS.find((o) => o.value === r)?.label ?? r;
export const seniorityLabel = (s: Seniority) =>
	SENIORITY_OPTIONS.find((o) => o.value === s)?.label ?? s;

/** The create form's raw values (inputs give strings). */
export interface EmployeeForm {
	name: string;
	email: string;
	role: Role;
	seniority: Seniority;
	contractHoursPerWeek: string;
}

export const emptyForm = (): EmployeeForm => ({
	name: '',
	email: '',
	role: 'EMPLOYEE',
	seniority: 'JUNIOR',
	contractHoursPerWeek: '40'
});

// Pragmatic check (something@domain.tld); staff has the final word.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type FormErrors = Partial<Record<keyof EmployeeForm, string>>;

/**
 * Validate with the rules of the bff contract (CreateEmployeeInput), so most mistakes are caught
 * before a round trip. Returns either the input to send or the errors per field.
 */
export function validateEmployee(
	form: EmployeeForm
):
	| { ok: true; input: Omit<CreateEmployeeInput, 'idempotencyKey'> }
	| { ok: false; errors: FormErrors } {
	const errors: FormErrors = {};
	const name = form.name.trim();
	const email = form.email.trim();
	const hours = Number(form.contractHoursPerWeek.replace(',', '.'));

	if (name.length === 0) errors.name = 'Enter a name.';
	else if (name.length > 200) errors.name = 'Use at most 200 characters.';
	if (!EMAIL.test(email)) errors.email = 'Enter a valid email address.';
	if (
		form.contractHoursPerWeek.trim() === '' ||
		!Number.isFinite(hours) ||
		hours <= 0 ||
		hours > 80
	) {
		errors.contractHoursPerWeek = 'Contract hours must be more than 0 and at most 80.';
	}

	if (Object.keys(errors).length > 0) return { ok: false, errors };
	return {
		ok: true,
		input: {
			name,
			email,
			role: form.role,
			seniority: form.seniority,
			contractHoursPerWeek: hours,
			departmentIds: [],
			skillIds: []
		}
	};
}

export function initials(name: string): string {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	const letters =
		parts.length > 1 ? [parts[0][0], parts[parts.length - 1][0]] : [parts[0]?.[0] ?? '?'];
	return letters.join('').toUpperCase();
}
