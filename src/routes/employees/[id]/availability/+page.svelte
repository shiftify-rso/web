<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
	import { api } from '#lib/api.js';
	import { EmployeeAvailabilityQuery } from '#lib/graphql/operations.js';
	import type { WeekFieldsFragment } from '#lib/graphql/generated/graphql.js';
	import { toUiError, type UiError } from '#lib/graphql/errors.js';
	import WeekGrid from '#lib/availability/week-grid.svelte';
	import {
		KIND_CLASSES,
		KIND_LABELS,
		KINDS,
		hoursByKind,
		toCells
	} from '#lib/availability/week.js';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { cn } from '#lib/utils.js';

	let name = $state<string | null>(null);
	let week = $state<WeekFieldsFragment | null>(null);
	let loading = $state(true);
	let error = $state<UiError | null>(null);

	const cells = $derived(toCells(week?.slots ?? []));
	const hours = $derived(hoursByKind(cells));

	onMount(async () => {
		const result = await api()
			.query(
				EmployeeAvailabilityQuery,
				{ employeeId: page.params.id ?? '' },
				{ requestPolicy: 'network-only' }
			)
			.toPromise();
		loading = false;
		name = result.data?.employee?.name ?? null;
		if (result.data?.employeeAvailability) {
			week = result.data.employeeAvailability;
		} else {
			error = result.error
				? toUiError(result.error)
				: { kind: 'server', message: 'Empty response.', fields: {} };
		}
	});
</script>

<svelte:head><title>{name ?? 'Employee'} · Availability · Shiftify</title></svelte:head>

<div class="flex flex-col gap-6">
	<div>
		<Button variant="ghost" size="sm" href={resolve('/employees')} class="mb-2 -ml-2">
			<ArrowLeftIcon />
			Employees
		</Button>
		<h1 class="text-2xl font-semibold tracking-tight">
			{name ?? 'Employee'} · availability
		</h1>
		<p class="text-muted-foreground">
			Their usual week, as they entered it. Only they can change it.
		</p>
	</div>

	{#if loading}
		<Skeleton class="h-[36rem] w-full rounded-xl" />
	{:else if error}
		<Alert.Root variant="destructive">
			<CircleAlertIcon />
			<Alert.Title>
				{error.kind === 'forbidden' ? 'No access' : "Couldn't load the availability"}
			</Alert.Title>
			<Alert.Description>
				{error.kind === 'forbidden'
					? "Only admins and managers can see other people's availability."
					: error.message}
			</Alert.Description>
		</Alert.Root>
	{:else if week}
		<div class="flex flex-wrap items-center gap-4 text-sm">
			{#each KINDS as kind (kind)}
				<span class="flex items-center gap-1.5">
					<span class={cn('size-3 rounded-sm', KIND_CLASSES[kind])}></span>
					{KIND_LABELS[kind]}
					<span class="text-muted-foreground tabular-nums">{hours[kind]} h</span>
				</span>
			{/each}
			{#if week.version === 0}
				<span class="ml-auto text-muted-foreground">Not set yet</span>
			{/if}
		</div>
		<WeekGrid {cells} readonly />
	{/if}
</div>
