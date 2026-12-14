import { describe, expect, it } from 'vitest';
import {
	addDays,
	availabilityFit,
	dateRange,
	inZone,
	mondayOf,
	weekday,
	zonedIso
} from './planner.js';
import type { WeekFieldsFragment } from '#lib/graphql/generated/graphql.js';

const week = (slots: WeekFieldsFragment['slots']): WeekFieldsFragment => ({
	employeeId: 'emp-001',
	version: 1,
	updatedAt: null,
	slots
});

describe('dates', () => {
	it('counts calendar days without a time zone', () => {
		expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
		expect(dateRange('2026-12-14', '2026-12-16')).toEqual([
			'2026-12-14',
			'2026-12-15',
			'2026-12-16'
		]);
		expect(weekday('2026-12-14')).toBe('MONDAY');
		expect(mondayOf('2026-12-20')).toBe('2026-12-14');
		expect(mondayOf('2026-12-14')).toBe('2026-12-14');
	});
});

describe('organization zone', () => {
	it('turns a wall-clock time into ISO with the offset valid then', () => {
		expect(zonedIso('2026-12-14T08:00')).toBe('2026-12-14T08:00:00+01:00');
		expect(zonedIso('2026-07-14T08:00')).toBe('2026-07-14T08:00:00+02:00');
		// The night clocks go forward (29 March 2026, 02:00 → 03:00).
		expect(zonedIso('2026-03-29T01:30')).toBe('2026-03-29T01:30:00+01:00');
		expect(zonedIso('2026-03-29T04:00')).toBe('2026-03-29T04:00:00+02:00');
	});

	it('reads any instant as the organization’s wall clock', () => {
		expect(inZone('2026-12-14T21:30:00Z')).toEqual({
			date: '2026-12-14',
			time: '22:30',
			minute: 1350
		});
		expect(inZone('2026-12-14T22:00:00+01:00').time).toBe('22:00');
	});
});

describe('availabilityFit', () => {
	const night = ['2026-12-18T22:00:00+01:00', '2026-12-19T06:00:00+01:00'] as const;

	it('checks each weekday an overnight shift touches', () => {
		const saturdayMorning = week([
			{ day: 'SATURDAY', start: '00:00', end: '04:00', kind: 'UNAVAILABLE' }
		]);
		expect(availabilityFit(saturdayMorning, ...night)).toBe('unavailable');
		const fridayLate = week([{ day: 'FRIDAY', start: '20:00', end: '24:00', kind: 'PREFER_NOT' }]);
		expect(availabilityFit(fridayLate, ...night)).toBe('prefer not');
	});

	it('ranks unavailable over preferences and knows unset weeks', () => {
		const mixed = week([
			{ day: 'FRIDAY', start: '22:00', end: '24:00', kind: 'PREFER' },
			{ day: 'SATURDAY', start: '05:00', end: '07:00', kind: 'UNAVAILABLE' }
		]);
		expect(availabilityFit(mixed, ...night)).toBe('unavailable');
		expect(availabilityFit(week([]), ...night)).toBe('not set');
		expect(availabilityFit(null, ...night)).toBeNull();
		const monday = week([{ day: 'MONDAY', start: '08:00', end: '16:00', kind: 'UNAVAILABLE' }]);
		expect(availabilityFit(monday, ...night)).toBe('no restriction');
	});
});
