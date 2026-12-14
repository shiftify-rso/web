export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type AvailabilityKind = 'prefer' | 'prefer_not' | 'unavailable';

export type AvailabilitySlot = {
	id: string;
	start: string;
	end: string;
	kind: AvailabilityKind;
};

export type WeeklyAvailability = Record<Weekday, AvailabilitySlot[]>;
export type AvailabilityGrid = Record<Weekday, (AvailabilityKind | null)[]>;

export const AVAILABILITY_KINDS: AvailabilityKind[] = ['prefer', 'prefer_not', 'unavailable'];

export const WEEKDAYS: { key: Weekday; label: string; short: string }[] = [
	{ key: 1, label: 'Monday', short: 'Mon' },
	{ key: 2, label: 'Tuesday', short: 'Tue' },
	{ key: 3, label: 'Wednesday', short: 'Wed' },
	{ key: 4, label: 'Thursday', short: 'Thu' },
	{ key: 5, label: 'Friday', short: 'Fri' },
	{ key: 6, label: 'Saturday', short: 'Sat' },
	{ key: 7, label: 'Sunday', short: 'Sun' }
];

export const KIND_LABELS: Record<AvailabilityKind, string> = {
	prefer: 'Prefer to work',
	prefer_not: 'Rather not',
	unavailable: 'Unavailable'
};

export function emptyWeek(): WeeklyAvailability {
	return { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };
}

export function toAvailabilityGrid(week: WeeklyAvailability): AvailabilityGrid {
	const grid: AvailabilityGrid = {
		1: Array(48).fill(null),
		2: Array(48).fill(null),
		3: Array(48).fill(null),
		4: Array(48).fill(null),
		5: Array(48).fill(null),
		6: Array(48).fill(null),
		7: Array(48).fill(null)
	};

	for (const day of WEEKDAYS) {
		for (const slot of week[day.key]) {
			const start = toMinutes(slot.start);
			const end = toMinutes(slot.end);
			for (let index = 0; index < 48; index += 1) {
				const cellStart = index * 30;
				if (cellStart >= start && cellStart + 30 <= end) grid[day.key][index] = slot.kind;
			}
		}
	}
	return grid;
}

export function fromAvailabilityGrid(grid: AvailabilityGrid): WeeklyAvailability {
	const week = emptyWeek();
	for (const day of WEEKDAYS) {
		let start = 0;
		let activeKind: AvailabilityKind | null = null;
		for (let index = 0; index <= 48; index += 1) {
			const kind = index < 48 ? grid[day.key][index] : null;
			if (kind === activeKind) continue;
			if (activeKind !== null) {
				const startTime = formatMinutes(start * 30);
				const endTime = formatMinutes(index * 30);
				week[day.key].push({ id: `${day.key}-${startTime}`, start: startTime, end: endTime, kind: activeKind });
			}
			activeKind = kind;
			start = index;
		}
	}
	return week;
}

export function formatMinutes(minutes: number): string {
	if (minutes === 1440) return '24:00';
	return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function toMinutes(value: string): number {
	const [hours, minutes] = value.split(':').map(Number);
	return hours * 60 + minutes;
}
