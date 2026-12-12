<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { auth } from '#lib/auth/auth.svelte.js';
	import AppShell from '#lib/components/app-shell.svelte';
	import FullPageStatus from '#lib/components/full-page-status.svelte';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	// Pages that work without a session: the OIDC redirect target and the page after sign-out.
	const PUBLIC_PATHS = ['/callback', '/signed-out'];
	const isPublic = $derived(PUBLIC_PATHS.includes(page.url.pathname));

	// Every other page needs a session; without one, go to Keycloak and come back here afterwards.
	$effect(() => {
		if (auth.ready && !auth.authenticated && !auth.signingOut && !isPublic) {
			void auth.login(page.url.pathname + page.url.search);
		}
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Shiftify</title>
</svelte:head>

{#if isPublic}
	{@render children()}
{:else if auth.signingOut}
	<FullPageStatus title="Signing out…" />
{:else if auth.authenticated}
	<AppShell mock={data.config.mock}>
		{@render children()}
	</AppShell>
{:else}
	<FullPageStatus title="Redirecting to sign in…" />
{/if}
