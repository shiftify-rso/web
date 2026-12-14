import type { WeekFieldsFragment, Weekday } from '#lib/graphql/generated/graphql.js';

/**
 * The organization's time zone. schedule uses one configured zone for now (its SCHEDULE_TIME_ZONE); shift times are
 * entered and shown in it, whatever the browser's zone is.
 */
export const ORG_ZONE = 'Europe/Ljubljana';

/**
 * Until staff serves positions, every shift has one slot for this position: "anyone".
 * schedule only needs a stable uuid; it resolves no positions itself.
 */
export const ANY_POSITION = '00000000-0000-4000-8000-000000000001';

const WEEKDAYS: readonly Weekday[] = [
	'SUNDAY',
	'MONDAY',
	'TUESDAY',
	'WEDNESDAY',
	'THURSDAY',
	'FRIDAY',
	'SATURDAY'
];

/** A calendar date "YYYY-MM-DD" plus days; pure date arithmetic, no time zone involved. */
export function addDays(date: string, days: number): string {
	const [year, month, day] = date.split('-').map(Number);
	return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function dateRange(start: string, end: string): string[] {
	const days: string[] = [];
	for (let date = start; date <= end; date = addDays(date, 1)) days.push(date);
	return days;
}

export function weekday(date: string): Weekday {
	const [year, month, day] = date.split('-').map(Number);
	return WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
}

/** The Monday on or before a date. */
export function mondayOf(date: string): string {
	return addDays(date, -((WEEKDAYS.indexOf(weekday(date)) + 6) % 7));
}

/** Wall-clock date, "HH:MM" and minute of day of an instant in a zone. */
export function inZone(
	instant: string | Date,
	zone = ORG_ZONE
): { date: string; time: string; minute: number } {
	const parts = new Intl.DateTimeFormat('en-CA', {
		timeZone: zone,
		hourCycle: 'h23',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit'
	}).formatToParts(typeof instant === 'string' ? new Date(instant) : instant);
	const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
	return {
		date: `${part('year')}-${part('month')}-${part('day')}`,
		time: `${part('hour')}:${part('minute')}`,
		minute: Number(part('hour')) * 60 + Number(part('minute'))
	};
}

/** The zone's offset from UTC in minutes at an instant (+60 for Ljubljana in winter). */
function offsetMinutes(epochMs: number, zone: string): number {
	const wall = inZone(new Date(epochMs), zone);
	const [year, month, day] = wall.date.split('-').map(Number);
	const wallMs = Date.UTC(year, month - 1, day, Math.floor(wall.minute / 60), wall.minute % 60);
	return Math.round((wallMs - Math.floor(epochMs / 60_000) * 60_000) / 60_000);
}

/**
 * A wall-clock "YYYY-MM-DDTHH:MM" in a zone as ISO 8601 with that zone's offset, e.g. "2026-12-14T08:00:00+01:00".
 * Across a DST change the offset valid at that wall-clock time is used.
 */
export function zonedIso(local: string, zone = ORG_ZONE): string {
	const [date, time] = local.split('T');
	const [year, month, day] = date.split('-').map(Number);
	const [hour, minute] = time.split(':').map(Number);
	const asUtc = Date.UTC(year, month - 1, day, hour, minute);
	let offset = offsetMinutes(asUtc, zone);
	offset = offsetMinutes(asUtc - offset * 60_000, zone);
	const sign = offset >= 0 ? '+' : '-';
	const abs = Math.abs(offset);
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${date}T${pad(hour)}:${pad(minute)}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

function toMinutes(time: string): number {
	if (time === '24:00') return 1440;
	const [hours, minutes] = time.split(':').map(Number);
	return hours * 60 + minutes;
}

export type AvailabilityFit =
	'unavailable' | 'prefer not' | 'prefers' | 'no restriction' | 'not set';

/**
 * How a shift fits an employee's recurring week, checked day by day in the organization's zone (an overnight
 * shift covers two weekdays). Informational: rules decides what is a violation.
 */
export function availabilityFit(
	week: WeekFieldsFragment | null | undefined,
	startsAt: string,
	endsAt: string,
	zone = ORG_ZONE
): AvailabilityFit | null {
	if (!week) return null;
	if (week.slots.length === 0) return 'not set';
	const start = inZone(startsAt, zone);
	const end = inZone(endsAt, zone);
	let unavailable = false;
	let preferNot = false;
	let prefer = false;
	for (let date = start.date; date <= end.date; date = addDays(date, 1)) {
		const from = date === start.date ? start.minute : 0;
		const to = date === end.date ? end.minute : 1440;
		if (to <= from) continue;
		for (const slot of week.slots) {
			if (slot.day !== weekday(date)) continue;
			if (from >= toMinutes(slot.end) || to <= toMinutes(slot.start)) continue;
			if (slot.kind === 'UNAVAILABLE') unavailable = true;
			else if (slot.kind === 'PREFER_NOT') preferNot = true;
			else prefer = true;
		}
	}
	if (unavailable) return 'unavailable';
	if (preferNot) return 'prefer not';
	if (prefer) return 'prefers';
	return 'no restriction';
}
