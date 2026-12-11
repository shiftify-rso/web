<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { auth } from '#lib/auth/auth.svelte.js';
	import FullPageStatus from '#lib/components/full-page-status.svelte';
	import { Button } from '#lib/components/ui/button/index.js';

	// Keycloak redirects here with ?code=…&state=…; exchange the code for tokens (PKCE).
	let error = $state<string | null>(null);

	onMount(async () => {
		try {
			const returnTo = await auth.completeLogin();
			// returnTo is the same-origin path we sent to Keycloak in the OIDC state (auth.completeLogin checks it).
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			await goto(returnTo, { replaceState: true });
		} catch (e) {
			console.error('login callback failed', e);
			error = e instanceof Error ? e.message : String(e);
		}
	});
</script>

{#if error}
	<FullPageStatus title="Sign-in didn't complete" description={error} busy={false}>
		<Button onclick={() => auth.login('/')}>Try again</Button>
	</FullPageStatus>
{:else}
	<FullPageStatus title="Signing you in…" />
{/if}
