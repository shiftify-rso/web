import type { AvailabilityKind, WeeklyAvailability } from './types.js';
import { emptyWeek, WEEKDAYS } from './types.js';

const dayNames = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
export type ApiAvailabilitySlot = {
	day: (typeof dayNames)[number];
	start: string;
	end: string;
	kind: AvailabilityKind;
};

export type AvailabilityResponse = {
	employee_id: string;
	version: number;
	updated_at: string | null;
	slots: ApiAvailabilitySlot[];
};

export function weekFromApi(slots: ApiAvailabilitySlot[]): WeeklyAvailability {
	const week = emptyWeek();
	for (const slot of slots) {
		const weekday = dayNames.indexOf(slot.day) + 1;
		if (weekday < 1 || weekday > 7) continue;
		week[weekday as 1 | 2 | 3 | 4 | 5 | 6 | 7].push({
			id: `${slot.day}-${slot.start}-${slot.kind}`,
			start: slot.start,
			end: slot.end,
			kind: slot.kind
		});
	}
	return week;
}

export function weekToApi(week: WeeklyAvailability): { slots: ApiAvailabilitySlot[] } {
	return {
		slots: WEEKDAYS.flatMap((day) =>
			week[day.key].map((slot) => ({
				day: dayNames[day.key - 1],
				start: slot.start,
				end: slot.end,
				kind: slot.kind
			}))
		)
	};
}
