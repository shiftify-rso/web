import type { Client } from '@urql/core';
import type { AppConfig } from '#lib/config.js';
import { auth } from '#lib/auth/auth.svelte.js';
import { createClient } from '#lib/graphql/client.js';

let client: Client | null = null;

/** Create the bff client once the config is known (root +layout.ts). */
export function initApi(config: AppConfig): void {
	client ??= createClient({
		url: config.graphqlUrl,
		token: () => auth.accessToken,
		onUnauthorized: () => {
			const here = window.location.pathname + window.location.search;
			void auth.login(here);
		}
	});
}

export function api(): Client {
	if (!client) throw new Error('initApi() has not run');
	return client;
}
