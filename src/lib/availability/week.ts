import type {
	AvailabilityKind,
	AvailabilitySlotInput,
	Weekday
} from '#lib/graphql/generated/graphql.js';

export const DAYS: readonly Weekday[] = [
	'MONDAY',
	'TUESDAY',
	'WEDNESDAY',
	'THURSDAY',
	'FRIDAY',
	'SATURDAY',
	'SUNDAY'
];
export const KINDS: readonly AvailabilityKind[] = ['PREFER', 'PREFER_NOT', 'UNAVAILABLE'];

/** The grid's resolution: 30-minute cells, 48 a day. */
export const CELL_MINUTES = 30;
export const CELLS_PER_DAY = (24 * 60) / CELL_MINUTES;

/** One cell per half hour, per day: `cells[day][cell]`, null where nothing is set. */
export type WeekCells = (AvailabilityKind | null)[][];

export const DAY_LABELS: Record<Weekday, string> = {
	MONDAY: 'Monday',
	TUESDAY: 'Tuesday',
	WEDNESDAY: 'Wednesday',
	THURSDAY: 'Thursday',
	FRIDAY: 'Friday',
	SATURDAY: 'Saturday',
	SUNDAY: 'Sunday'
};

export const KIND_LABELS: Record<AvailabilityKind, string> = {
	PREFER: 'Prefer',
	PREFER_NOT: 'Prefer not',
	UNAVAILABLE: 'Unavailable'
};

export const KIND_CLASSES: Record<AvailabilityKind, string> = {
	PREFER: 'bg-emerald-500/80',
	PREFER_NOT: 'bg-amber-400/80',
	UNAVAILABLE: 'bg-rose-500/80'
};

export function emptyWeek(): WeekCells {
	return DAYS.map(() => Array<AvailabilityKind | null>(CELLS_PER_DAY).fill(null));
}

export function toMinutes(time: string): number {
	const [hours, minutes] = time.split(':').map(Number);
	return hours * 60 + minutes;
}

export function formatMinutes(minutes: number): string {
	return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** A cell takes the kind of the slot that covers its start; times off the half hour are rounded that way. */
export function toCells(
	slots: readonly { day: Weekday; start: string; end: string; kind: AvailabilityKind }[]
): WeekCells {
	const week = emptyWeek();
	for (const slot of slots) {
		const day = week[DAYS.indexOf(slot.day)];
		const start = toMinutes(slot.start);
		const end = toMinutes(slot.end);
		for (let cell = 0; cell < CELLS_PER_DAY; cell++) {
			const minute = cell * CELL_MINUTES;
			if (minute >= start && minute < end) day[cell] = slot.kind;
		}
	}
	return week;
}

/** Each run of equal cells becomes one slot, in day and time order, as availability stores them. */
export function toSlots(week: WeekCells): AvailabilitySlotInput[] {
	const slots: AvailabilitySlotInput[] = [];
	week.forEach((cells, dayIndex) => {
		let cell = 0;
		while (cell < CELLS_PER_DAY) {
			const kind = cells[cell];
			let end = cell + 1;
			while (end < CELLS_PER_DAY && cells[end] === kind) end++;
			if (kind) {
				slots.push({
					day: DAYS[dayIndex],
					start: formatMinutes(cell * CELL_MINUTES),
					end: formatMinutes(end * CELL_MINUTES),
					kind
				});
			}
			cell = end;
		}
	});
	return slots;
}

export function sameWeek(a: WeekCells, b: WeekCells): boolean {
	return a.every((cells, day) => cells.every((kind, cell) => kind === b[day][cell]));
}

/** Hours per kind over the whole week. */
export function hoursByKind(week: WeekCells): Record<AvailabilityKind, number> {
	const hours: Record<AvailabilityKind, number> = { PREFER: 0, PREFER_NOT: 0, UNAVAILABLE: 0 };
	for (const cells of week) {
		for (const kind of cells) if (kind) hours[kind] += CELL_MINUTES / 60;
	}
	return hours;
}

export function copyDay(week: WeekCells, from: number, to: readonly number[]): WeekCells {
	return week.map((cells, day) => (to.includes(day) ? [...week[from]] : cells));
}
