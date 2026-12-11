<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Spinner } from '#lib/components/ui/spinner/index.js';

	let {
		title,
		description,
		busy = true,
		children
	}: { title: string; description?: string; busy?: boolean; children?: Snippet } = $props();
</script>

<main class="grid min-h-svh place-items-center bg-muted/40 p-6">
	<div class="flex max-w-sm flex-col items-center gap-3 text-center" aria-live="polite">
		{#if busy}
			<Spinner class="size-6 text-primary" />
		{/if}
		<h1 class="text-lg font-semibold">{title}</h1>
		{#if description}
			<p class="text-sm text-muted-foreground">{description}</p>
		{/if}
		{@render children?.()}
	</div>
</main>
