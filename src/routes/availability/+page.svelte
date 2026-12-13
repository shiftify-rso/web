<script lang="ts">
	import { onMount } from 'svelte';
	import { beforeNavigate } from '$app/navigation';
	import CalendarCheckIcon from '@lucide/svelte/icons/calendar-check';
	import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import EraserIcon from '@lucide/svelte/icons/eraser';
	import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
	import { api } from '#lib/api.js';
	import { auth } from '#lib/auth/auth.svelte.js';
	import { MyAvailabilityQuery, SetMyAvailabilityMutation } from '#lib/graphql/operations.js';
	import type { AvailabilityKind, WeekFieldsFragment } from '#lib/graphql/generated/graphql.js';
	import { toUiError, type UiError } from '#lib/graphql/errors.js';
	import WeekGrid from '#lib/availability/week-grid.svelte';
	import {
		KIND_CLASSES,
		KIND_LABELS,
		KINDS,
		copyDay,
		emptyWeek,
		hoursByKind,
		sameWeek,
		toCells,
		toSlots,
		type WeekCells
	} from '#lib/availability/week.js';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import { cn } from '#lib/utils.js';

	const KIND_HINTS: Record<AvailabilityKind, string> = {
		PREFER: 'Times you would like to work.',
		PREFER_NOT: 'You can work, but would rather not.',
		UNAVAILABLE: "Times you can't work."
	};

	const isEmployee = $derived(auth.claims.employeeId !== undefined);

	let saved = $state<WeekFieldsFragment | null>(null);
	let savedCells = $state<WeekCells>(emptyWeek());
	let cells = $state<WeekCells>(emptyWeek());
	let brush = $state<AvailabilityKind | null>('PREFER');
	let loading = $state(true);
	let saving = $state(false);
	let error = $state<UiError | null>(null);
	let stale = $state(false);
	let justSaved = $state(false);

	const dirty = $derived(!sameWeek(cells, savedCells));
	const hours = $derived(hoursByKind(cells));

	function show(week: WeekFieldsFragment) {
		saved = week;
		savedCells = toCells(week.slots);
		cells = toCells(week.slots);
	}

	async function load() {
		loading = true;
		const result = await api()
			.query(MyAvailabilityQuery, {}, { requestPolicy: 'network-only' })
			.toPromise();
		loading = false;
		if (result.data) {
			show(result.data.myAvailability);
			error = null;
			stale = false;
		} else {
			error = result.error
				? toUiError(result.error)
				: { kind: 'server', message: 'Empty response.', fields: {} };
		}
	}

	async function save() {
		saving = true;
		justSaved = false;
		const result = await api()
			.mutation(SetMyAvailabilityMutation, {
				slots: toSlots(cells),
				expectedVersion: saved?.version ?? 0
			})
			.toPromise();
		saving = false;
		if (result.data) {
			show(result.data.setMyAvailability);
			error = null;
			justSaved = true;
			return;
		}
		stale =
			result.error?.graphQLErrors.some((e) => e.extensions?.code === 'STALE_VERSION') ?? false;
		error = result.error
			? toUiError(result.error)
			: { kind: 'server', message: 'Empty response.', fields: {} };
	}

	function discard() {
		cells = toCells(saved?.slots ?? []);
		justSaved = false;
	}

	beforeNavigate(({ cancel }) => {
		if (dirty && !confirm('You have unsaved availability. Leave without saving?')) cancel();
	});

	onMount(() => {
		if (isEmployee) void load();
		else loading = false;
	});

	const updated = $derived(
		saved?.updatedAt
			? new Date(saved.updatedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
			: null
	);
</script>

<svelte:head><title>Availability · Shiftify</title></svelte:head>

<div class="flex flex-col gap-6">
	<div class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">My availability</h1>
			<p class="text-muted-foreground">
				Your usual week. Your managers see it when they plan shifts.
			</p>
		</div>
		{#if isEmployee && !loading && saved}
			<p class="text-sm text-muted-foreground" data-testid="availability-status">
				{#if dirty}
					Unsaved changes
				{:else if updated}
					Saved {updated}
				{:else}
					Not set yet
				{/if}
			</p>
		{/if}
	</div>

	{#if !isEmployee}
		<Empty.Root class="border bg-background">
			<Empty.Header>
				<Empty.Media variant="icon"><CalendarCheckIcon /></Empty.Media>
				<Empty.Title>Only employees have availability</Empty.Title>
				<Empty.Description>
					Your account isn't linked to an employee. Employees an admin adds get one automatically
					when they first sign in.
				</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{:else if loading}
		<div class="flex flex-col gap-3" aria-busy="true">
			<Skeleton class="h-10 w-full max-w-xl" />
			<Skeleton class="h-[36rem] w-full rounded-xl" />
		</div>
	{:else}
		{#if error}
			<Alert.Root variant="destructive">
				<CircleAlertIcon />
				<Alert.Title>
					{stale
						? 'Your availability changed somewhere else'
						: "Couldn't load or save availability"}
				</Alert.Title>
				<Alert.Description class="flex flex-col items-start gap-2">
					{stale
						? 'It was saved from another tab or device since you opened this page. Load the latest version, then make your changes again.'
						: (Object.values(error.fields)[0] ?? error.message)}
					{#if stale || !saved}
						<Button size="sm" variant="outline" onclick={load}>Load the latest</Button>
					{/if}
				</Alert.Description>
			</Alert.Root>
		{/if}
		{#if justSaved && !dirty}
			<Alert.Root class="border-primary/30 bg-primary/5">
				<CircleCheckIcon class="text-primary" />
				<Alert.Title>Availability saved</Alert.Title>
				<Alert.Description>Your managers see the new week now.</Alert.Description>
			</Alert.Root>
		{/if}

		{#if saved}
			<div class="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Paint with">
				{#each KINDS as kind (kind)}
					<Button
						variant={brush === kind ? 'secondary' : 'ghost'}
						size="sm"
						aria-pressed={brush === kind}
						title={KIND_HINTS[kind]}
						onclick={() => (brush = kind)}
						class={cn(brush === kind && 'ring-2 ring-ring/40')}
					>
						<span class={cn('size-3 rounded-sm', KIND_CLASSES[kind])}></span>
						{KIND_LABELS[kind]}
						<span class="text-xs text-muted-foreground tabular-nums">{hours[kind]} h</span>
					</Button>
				{/each}
				<Button
					variant={brush === null ? 'secondary' : 'ghost'}
					size="sm"
					aria-pressed={brush === null}
					onclick={() => (brush = null)}
					class={cn(brush === null && 'ring-2 ring-ring/40')}
				>
					<EraserIcon />
					Erase
				</Button>

				<div class="ml-auto flex flex-wrap gap-2">
					<Button
						variant="outline"
						size="sm"
						title="Make Tuesday to Friday the same as Monday"
						onclick={() => (cells = copyDay(cells, 0, [1, 2, 3, 4]))}
					>
						<CopyIcon />
						Copy Monday to weekdays
					</Button>
					<Button variant="outline" size="sm" onclick={() => (cells = emptyWeek())}>
						Clear week
					</Button>
				</div>
			</div>

			<p class="-mt-3 text-sm text-muted-foreground">
				Pick a kind, then tap or drag over the grid. Painting over the same kind erases it.
			</p>

			<WeekGrid bind:cells {brush} />

			<div class="flex flex-wrap items-center justify-end gap-2">
				<Button variant="ghost" onclick={discard} disabled={!dirty || saving}>
					<RotateCcwIcon />
					Discard changes
				</Button>
				<Button onclick={save} disabled={!dirty || saving}>
					{#if saving}<Spinner />{/if}
					Save availability
				</Button>
			</div>
		{/if}
	{/if}
</div>
