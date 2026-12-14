import type { CombinedError } from '@urql/core';

/** A GraphQL error turned into what a page shows: one message plus per-field messages. */
export interface UiError {
	kind: 'network' | 'unauthorized' | 'forbidden' | 'invalid' | 'not-found' | 'server';
	message: string;
	fields: Record<string, string>;
}

const CODE_MESSAGES: Record<string, string> = {
	EMAIL_TAKEN: 'An employee with this email already exists.',
	INVALID_EMAIL: 'Enter a valid email address.',
	NAME_REQUIRED: 'Enter a name.',
	HOURS_OUT_OF_RANGE: 'Contract hours must be more than 0 and at most 80.',
	OVERLAPPING_SLOTS: 'Two slots on the same day overlap.',
	INVALID_TIME: 'Times must be between 00:00 and 24:00.',
	EMPTY_RANGE: 'A slot must end after it starts.',
	TOO_MANY_SLOTS: 'Too many slots in one week.',
	INVALID_PERIOD: 'The week must end on or after its start, and last at most 63 days.',
	INVALID_SHIFT_TIME: 'A shift must end after it starts and last at most 24 hours.',
	SHIFT_OUTSIDE_PERIOD: 'A shift must start on a day of this schedule.',
	INVALID_SLOTS: 'A shift needs 1–50 people.'
};

/** HTTP status of the response behind an urql error, if there was one. */
export function httpStatus(error: CombinedError): number | undefined {
	const res: unknown = error.response;
	if (res && typeof res === 'object' && 'status' in res && typeof res.status === 'number') {
		return res.status;
	}
	return undefined;
}

/**
 * Map an urql CombinedError using the contract's conventions (bff/contracts/schema.graphql):
 * `extensions.classification`, and for input validation `extensions.field` + `extensions.code`.
 */
export function toUiError(error: CombinedError): UiError {
	if (error.networkError || error.graphQLErrors.length === 0) {
		if (httpStatus(error) === 401) {
			return {
				kind: 'unauthorized',
				message: 'Your session has expired. Sign in again.',
				fields: {}
			};
		}
		return {
			kind: 'network',
			message: "Can't reach the Shiftify API. Check your connection and try again.",
			fields: {}
		};
	}

	const fields: Record<string, string> = {};
	let kind: UiError['kind'] = 'server';
	const messages: string[] = [];
	for (const e of error.graphQLErrors) {
		const ext = e.extensions ?? {};
		const classification = typeof ext.classification === 'string' ? ext.classification : '';
		const code = typeof ext.code === 'string' ? ext.code : '';
		if (classification === 'BAD_REQUEST' && typeof ext.field === 'string') {
			fields[ext.field] = CODE_MESSAGES[code] ?? e.message;
			kind = 'invalid';
			continue;
		}
		if (classification === 'UNAUTHORIZED') kind = 'unauthorized';
		else if (classification === 'FORBIDDEN') kind = 'forbidden';
		else if (classification === 'NOT_FOUND') kind = 'not-found';
		else if (classification === 'BAD_REQUEST') kind = 'invalid';
		messages.push(e.message);
	}

	const fallback: Record<UiError['kind'], string> = {
		network: '',
		unauthorized: 'Your session has expired. Sign in again.',
		forbidden: "You don't have permission to do this.",
		invalid: 'Some fields need attention.',
		'not-found': 'Not found.',
		server: 'Something went wrong on our side. Try again.'
	};
	const message =
		kind === 'server' || kind === 'forbidden' || kind === 'unauthorized'
			? fallback[kind]
			: (messages[0] ?? fallback[kind]);
	return { kind, message, fields };
}
