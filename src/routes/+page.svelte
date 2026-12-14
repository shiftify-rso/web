<script lang="ts">
	import { goto } from '$app/navigation';
	import { getContext } from 'svelte';
	import { SESSION_KEY, type AuthState } from '#lib/auth/session.svelte.js';

	const session = getContext<AuthState>(SESSION_KEY);
	$effect(() => {
		if (session.status === 'authenticated') {
			void goto(session.role === 'admin' ? '/employees' : '/availability');
		}
	});
</script>

<svelte:head><title>Shiftify</title></svelte:head>
<p class="redirect-state">Opening your Shiftify workspace…</p>

<style>
	.redirect-state { margin: 3rem auto; color: #798190; text-align: center; font-size: 0.8rem; }
</style>
