<script lang="ts">
	import { auth } from '#lib/auth/auth.svelte.js';
	import FullPageStatus from '#lib/components/full-page-status.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
</script>

<svelte:head><title>Signed out · Shiftify</title></svelte:head>

<FullPageStatus
	title="You're signed out"
	description="Your Shiftify session has ended on this device."
	busy={false}
>
	<Button onclick={() => auth.login('/')}>Sign in again</Button>
</FullPageStatus>
