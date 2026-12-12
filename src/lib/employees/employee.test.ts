import { describe, expect, it } from 'vitest';
import { emptyForm, initials, validateEmployee } from './employee.js';

describe('validateEmployee', () => {
	it('accepts a valid form and trims, converting hours (also with a decimal comma)', () => {
		const r = validateEmployee({
			...emptyForm(),
			name: '  Ana Novak ',
			email: ' ana@shiftify.test ',
			contractHoursPerWeek: '37,5'
		});
		expect(r).toEqual({
			ok: true,
			input: {
				name: 'Ana Novak',
				email: 'ana@shiftify.test',
				role: 'EMPLOYEE',
				seniority: 'JUNIOR',
				contractHoursPerWeek: 37.5,
				departmentIds: [],
				skillIds: []
			}
		});
	});

	it('reports every invalid field', () => {
		const r = validateEmployee({
			...emptyForm(),
			name: ' ',
			email: 'ana@',
			contractHoursPerWeek: '0'
		});
		expect(r.ok).toBe(false);
		if (!r.ok)
			expect(Object.keys(r.errors).sort()).toEqual(['contractHoursPerWeek', 'email', 'name']);
	});

	it('enforces the contract limits for hours and name length', () => {
		const base = { ...emptyForm(), name: 'A', email: 'a@b.co' };
		expect(validateEmployee({ ...base, contractHoursPerWeek: '80' }).ok).toBe(true);
		expect(validateEmployee({ ...base, contractHoursPerWeek: '80.5' }).ok).toBe(false);
		expect(validateEmployee({ ...base, contractHoursPerWeek: 'abc' }).ok).toBe(false);
		expect(validateEmployee({ ...base, contractHoursPerWeek: '' }).ok).toBe(false);
		expect(
			validateEmployee({ ...base, name: 'x'.repeat(201), contractHoursPerWeek: '10' }).ok
		).toBe(false);
	});
});

describe('initials', () => {
	it('uses the first and last name', () => {
		expect(initials('Ana Marija Novak')).toBe('AN');
		expect(initials('žiga')).toBe('Ž');
		expect(initials('')).toBe('?');
	});
});
