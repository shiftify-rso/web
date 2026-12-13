import { describe, expect, it } from 'vitest';
import { copyDay, emptyWeek, hoursByKind, sameWeek, toCells, toSlots } from './week.js';

describe('weekly availability grid', () => {
	it('turns slots into half-hour cells and back, merging runs', () => {
		const slots = [
			{ day: 'MONDAY', start: '08:00', end: '12:00', kind: 'PREFER' },
			{ day: 'MONDAY', start: '12:00', end: '16:00', kind: 'PREFER' },
			{ day: 'SUNDAY', start: '22:00', end: '24:00', kind: 'UNAVAILABLE' }
		] as const;

		const week = toCells(slots);

		expect(week[0].filter(Boolean)).toHaveLength(16);
		expect(week[6][47]).toBe('UNAVAILABLE');
		expect(toSlots(week)).toEqual([
			{ day: 'MONDAY', start: '08:00', end: '16:00', kind: 'PREFER' },
			{ day: 'SUNDAY', start: '22:00', end: '24:00', kind: 'UNAVAILABLE' }
		]);
	});

	it('keeps touching runs of different kinds apart', () => {
		const week = emptyWeek();
		week[2][16] = 'PREFER';
		week[2][17] = 'PREFER_NOT';

		expect(toSlots(week)).toEqual([
			{ day: 'WEDNESDAY', start: '08:00', end: '08:30', kind: 'PREFER' },
			{ day: 'WEDNESDAY', start: '08:30', end: '09:00', kind: 'PREFER_NOT' }
		]);
	});

	it('rounds times that are not on the half hour by the cell start', () => {
		const week = toCells([{ day: 'FRIDAY', start: '08:15', end: '09:10', kind: 'PREFER' }]);

		expect(toSlots(week)).toEqual([
			{ day: 'FRIDAY', start: '08:30', end: '09:30', kind: 'PREFER' }
		]);
	});

	it('counts hours, compares weeks and copies a day', () => {
		const week = toCells([{ day: 'MONDAY', start: '09:00', end: '17:00', kind: 'PREFER' }]);
		const copied = copyDay(week, 0, [1, 2, 3, 4]);

		expect(hoursByKind(copied)).toEqual({ PREFER: 40, PREFER_NOT: 0, UNAVAILABLE: 0 });
		expect(sameWeek(week, copied)).toBe(false);
		expect(sameWeek(copied, copyDay(copied, 0, [1]))).toBe(true);
	});
});
