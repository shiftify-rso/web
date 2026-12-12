<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import FullPageStatus from '#lib/components/full-page-status.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
</script>

<FullPageStatus
	title={page.status === 404 ? 'Page not found' : 'Something went wrong'}
	description={page.status === 404 ? undefined : page.error?.message}
	busy={false}
>
	<Button href={resolve('/')} variant="outline">Back to Shiftify</Button>
</FullPageStatus>
