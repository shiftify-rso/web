<script lang="ts">
	import { resolve } from '$app/paths';
	import UsersIcon from '@lucide/svelte/icons/users';
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import CalendarCheckIcon from '@lucide/svelte/icons/calendar-check';
	import ShieldCheckIcon from '@lucide/svelte/icons/shield-check';
	import { auth } from '#lib/auth/auth.svelte.js';
	import { hasAnyRole } from '#lib/auth/claims.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';

	const claims = $derived(auth.claims);
	const canSeeEmployees = $derived(hasAnyRole(claims.roles, ['admin', 'manager']));
	const firstName = $derived(auth.user?.profile.given_name ?? auth.displayName);
	const expires = $derived(
		claims.exp
			? new Date(claims.exp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
			: '—'
	);
</script>

<svelte:head><title>Home · Shiftify</title></svelte:head>

<div class="flex flex-col gap-8">
	<div>
		<h1 class="text-2xl font-semibold tracking-tight">Hi, {firstName}</h1>
		<p class="text-muted-foreground">Shift scheduling for your organization.</p>
	</div>

	<div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
		{#if canSeeEmployees}
			<Card.Root>
				<Card.Header>
					<UsersIcon class="mb-2 size-5 text-primary" />
					<Card.Title>Employees</Card.Title>
					<Card.Description>
						{#if claims.roles.includes('admin')}
							Add people to your organization. Their login follows automatically.
						{:else}
							See who works in your organization.
						{/if}
					</Card.Description>
				</Card.Header>
				<Card.Footer>
					<Button href={resolve('/employees')} variant="outline">Open employees</Button>
				</Card.Footer>
			</Card.Root>
		{/if}

		{#if claims.employeeId}
			<Card.Root>
				<Card.Header>
					<CalendarCheckIcon class="mb-2 size-5 text-primary" />
					<Card.Title>Availability</Card.Title>
					<Card.Description>
						Mark the hours you prefer, would rather not, or can't work in a usual week.
					</Card.Description>
				</Card.Header>
				<Card.Footer>
					<Button href={resolve('/availability')} variant="outline">Set availability</Button>
				</Card.Footer>
			</Card.Root>
		{/if}

		<Card.Root>
			<Card.Header>
				<CalendarDaysIcon class="mb-2 size-5 text-primary" />
				<Card.Title>Schedule</Card.Title>
				<Card.Description>
					{#if canSeeEmployees}
						Build a draft around your team's saved availability and review schedule checks.
					{:else}
						See the shifts your manager has published for you.
					{/if}
				</Card.Description>
			</Card.Header>
			<Card.Footer>
				<Button href={resolve('/schedule')} variant="outline">Open schedule</Button>
			</Card.Footer>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<ShieldCheckIcon class="mb-2 size-5 text-primary" />
				<Card.Title>Your session</Card.Title>
				<Card.Description>Signed in with Keycloak (OpenID Connect, PKCE).</Card.Description>
			</Card.Header>
			<Card.Content>
				<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
					<dt class="text-muted-foreground">Roles</dt>
					<dd class="flex flex-wrap gap-1">
						{#each claims.roles as role (role)}
							<Badge variant="secondary" class="capitalize">{role}</Badge>
						{:else}
							<span>none</span>
						{/each}
					</dd>
					<dt class="text-muted-foreground">Organization</dt>
					<dd>
						{#if claims.orgId}
							<code class="text-xs">{claims.orgId}</code>
						{:else}
							<span class="text-muted-foreground">not in token yet</span>
						{/if}
					</dd>
					<dt class="text-muted-foreground">Token until</dt>
					<dd>{expires} <span class="text-muted-foreground">(renews automatically)</span></dd>
				</dl>
			</Card.Content>
		</Card.Root>
	</div>
</div>
