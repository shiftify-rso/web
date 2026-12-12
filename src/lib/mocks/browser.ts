/**
 * Starts the mock bff in the browser (config `mock: true`): MSW's service worker answers requests
 * to the GraphQL endpoint with createMockBff(); every other request goes to the network as usual.
 * Loaded with a dynamic import, so it is a separate chunk that runs only when mocking is on.
 */
import { setupWorker } from 'msw/browser';
import { graphql } from 'msw/graphql';
import { HttpResponse, delay } from 'msw';
import { createMockBff, type MockBff } from './bff.js';

let started: Promise<MockBff> | undefined;

export function startMockBff(graphqlUrl: string): Promise<MockBff> {
	started ??= start(graphqlUrl);
	return started;
}

async function start(graphqlUrl: string): Promise<MockBff> {
	const mock = createMockBff({ storage: window.localStorage });
	const worker = setupWorker(
		graphql.link(graphqlUrl).operation(async ({ query, variables, operationName, request }) => {
			// The gateway rejects requests without a valid JWT before they reach bff.
			const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
			if (!token) return new HttpResponse(null, { status: 401 });
			await delay(250); // keep loading states visible, like a real round trip
			const result = await mock.execute({ query, variables, operationName, token });
			return HttpResponse.json(result);
		})
	);
	await worker.start({
		// Absolute: the app's routes are nested (/employees/new), the worker lives at the root.
		serviceWorker: { url: '/mockServiceWorker.js' },
		onUnhandledFrame: 'bypass',
		quiet: true
	});
	// Handy in the browser console: shiftifyMock.reset() restores the seed data.
	(window as unknown as { shiftifyMock: MockBff }).shiftifyMock = mock;
	return mock;
}
