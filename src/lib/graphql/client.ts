import { Client, cacheExchange, fetchExchange, mapExchange } from '@urql/core';
import { httpStatus } from './errors.js';

export interface ClientOptions {
	url: string;
	/** Current access token; read for every request, so refreshed tokens are picked up. */
	token: () => string | undefined;
	/** Called when bff (or the gateway) rejects the token, to send the user to login again. */
	onUnauthorized: () => void;
}

/**
 * urql client for bff. The document cache drops cached results that contain a type a mutation
 * returned, so the employee list refetches after createEmployee.
 */
export function createClient({ url, token, onUnauthorized }: ClientOptions): Client {
	return new Client({
		url,
		preferGetMethod: false,
		exchanges: [
			mapExchange({
				onError(error) {
					const unauthorized =
						httpStatus(error) === 401 ||
						error.graphQLErrors.some((e) => e.extensions?.classification === 'UNAUTHORIZED');
					if (unauthorized) onUnauthorized();
				}
			}),
			cacheExchange,
			fetchExchange
		],
		fetchOptions: (): RequestInit => {
			const t = token();
			const headers: Record<string, string> = t ? { authorization: `Bearer ${t}` } : {};
			return { headers };
		}
	});
}
