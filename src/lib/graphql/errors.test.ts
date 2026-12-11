import { describe, expect, it } from 'vitest';
import { CombinedError } from '@urql/core';
import { GraphQLError } from 'graphql';
import { toUiError } from './errors.js';

const gqlError = (message: string, extensions: Record<string, unknown>) =>
	new CombinedError({ graphQLErrors: [new GraphQLError(message, { extensions })] });

describe('toUiError', () => {
	it('maps input validation errors to fields with friendly messages', () => {
		const e = toUiError(
			gqlError('Email already in use.', {
				classification: 'BAD_REQUEST',
				field: 'email',
				code: 'EMAIL_TAKEN'
			})
		);
		expect(e.kind).toBe('invalid');
		expect(e.fields).toEqual({ email: 'An employee with this email already exists.' });
	});

	it('maps FORBIDDEN and unknown errors without leaking server messages', () => {
		expect(
			toUiError(gqlError('Requires role admin.', { classification: 'FORBIDDEN' }))
		).toMatchObject({ kind: 'forbidden', message: "You don't have permission to do this." });
		expect(
			toUiError(gqlError('NullPointerException at …', { classification: 'INTERNAL_ERROR' }))
		).toMatchObject({ kind: 'server', message: 'Something went wrong on our side. Try again.' });
	});

	it('maps network failures and 401 responses', () => {
		expect(toUiError(new CombinedError({ networkError: new Error('Failed to fetch') })).kind).toBe(
			'network'
		);
		const unauthorized = new CombinedError({
			networkError: new Error('Unauthorized'),
			response: { status: 401 }
		});
		expect(toUiError(unauthorized).kind).toBe('unauthorized');
	});
});
