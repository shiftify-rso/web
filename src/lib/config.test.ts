import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, parseConfig } from './config.js';

const ORIGIN = 'http://localhost';

describe('parseConfig', () => {
	it('resolves relative URLs against the page origin', () => {
		const c = parseConfig(
			{ authority: '/auth/realms/shiftify-prod', graphqlUrl: '/graphql' },
			'https://shiftify.example'
		);
		expect(c.authority).toBe('https://shiftify.example/auth/realms/shiftify-prod');
		expect(c.graphqlUrl).toBe('https://shiftify.example/graphql');
	});

	it('keeps absolute URLs (Vite dev server on :5173 with Keycloak on :80)', () => {
		const c = parseConfig(
			{ authority: 'http://localhost/auth/realms/shiftify-dev' },
			'http://localhost:5173'
		);
		expect(c.authority).toBe('http://localhost/auth/realms/shiftify-dev');
		expect(c.graphqlUrl).toBe('http://localhost:5173/graphql');
	});

	it('falls back to defaults for missing or wrongly typed values', () => {
		const c = parseConfig({ clientId: 42, mock: 'yes', extra: true }, ORIGIN);
		expect(c.clientId).toBe(DEFAULT_CONFIG.clientId);
		expect(c.mock).toBe(false);
		expect(parseConfig(null, ORIGIN)).toEqual({
			authority: 'http://localhost/auth/realms/shiftify-dev',
			clientId: 'web',
			graphqlUrl: 'http://localhost/graphql',
			mock: false
		});
	});
});
