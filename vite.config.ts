import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { msw } from 'msw/vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		// Serves MSW's service worker at /mockServiceWorker.js in dev and emits it with the build.
		// It is registered only when config.json has "mock": true (src/lib/mocks/browser.ts).
		msw({ mode: 'worker-only' }),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// SPA: every route falls back to index.html; nginx does the same in the cluster.
			adapter: adapter({ fallback: 'index.html' })
		})
	],
	build: {
		// The largest chunk is the mock bff (graphql-js + MSW), loaded only when mocking is on.
		chunkSizeWarningLimit: 700
	},
	server: {
		port: 5173,
		strictPort: true,
		// With "mock": false, `npm run dev` talks to the bff running in the kind cluster.
		proxy: { '/graphql': 'http://localhost' }
	},
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'unit',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
