import type { WeeklyAvailability } from './types';

export const employeeWeek: WeeklyAvailability = {
	1: [{ id: 'm1', start: '08:00', end: '16:00', kind: 'prefer' }],
	2: [{ id: 't1', start: '12:00', end: '20:00', kind: 'prefer' }],
	3: [{ id: 'w1', start: '08:00', end: '12:00', kind: 'prefer_not' }],
	4: [{ id: 'th1', start: '08:00', end: '16:00', kind: 'prefer' }],
	5: [{ id: 'f1', start: '09:00', end: '17:00', kind: 'prefer' }],
	6: [{ id: 'sa1', start: '00:00', end: '24:00', kind: 'unavailable' }],
	7: []
};

export const teammateWeeks: Record<string, WeeklyAvailability> = {
	ana: employeeWeek,
	mark: {
		1: [{ id: 'am1', start: '07:00', end: '15:00', kind: 'prefer' }],
		2: [{ id: 'at1', start: '07:00', end: '15:00', kind: 'prefer' }],
		3: [],
		4: [{ id: 'ath1', start: '14:00', end: '22:00', kind: 'prefer' }],
		5: [{ id: 'af1', start: '14:00', end: '22:00', kind: 'prefer_not' }],
		6: [],
		7: [{ id: 'asu1', start: '00:00', end: '24:00', kind: 'unavailable' }]
	},
	lea: {
		1: [{ id: 'lm1', start: '10:00', end: '18:00', kind: 'prefer' }],
		2: [],
		3: [{ id: 'lw1', start: '10:00', end: '18:00', kind: 'prefer' }],
		4: [{ id: 'lth1', start: '08:00', end: '12:00', kind: 'prefer_not' }],
		5: [{ id: 'lf1', start: '10:00', end: '18:00', kind: 'prefer' }],
		6: [{ id: 'lsa1', start: '08:00', end: '14:00', kind: 'prefer' }],
		7: []
	}
};

export const employees = [
	{ id: 'ana', name: 'Ana Kovač', role: 'Employee', initials: 'AK', color: 'violet' },
	{ id: 'mark', name: 'Mark Novak', role: 'Employee', initials: 'MN', color: 'blue' },
	{ id: 'lea', name: 'Lea Zupan', role: 'Employee', initials: 'LZ', color: 'peach' }
];
