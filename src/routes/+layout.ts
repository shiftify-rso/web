import { initApi } from '#lib/api.js';
import { auth } from '#lib/auth/auth.svelte.js';
import { loadConfig } from '#lib/config.js';
import type { LayoutLoad } from './$types';

// A single-page app: everything renders in the browser, nginx serves index.html for every route.
export const ssr = false;
export const prerender = false;

export const load: LayoutLoad = async ({ fetch }) => {
	const config = await loadConfig(fetch, window.location.origin);
	if (config.mock) {
		try {
			const { startMockBff } = await import('#lib/mocks/browser.js');
			await startMockBff(config.graphqlUrl);
		} catch (err) {
			// Without the mock, pages show that the API is unreachable instead of failing to load.
			console.error('mock bff did not start', err);
		}
	}
	await auth.init(config);
	initApi(config);
	return { config };
};
