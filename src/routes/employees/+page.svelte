<script lang="ts">
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import UsersIcon from '@lucide/svelte/icons/users';
	import CalendarCheckIcon from '@lucide/svelte/icons/calendar-check';
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
	import { api } from '#lib/api.js';
	import { auth } from '#lib/auth/auth.svelte.js';
	import { EmployeesQuery } from '#lib/graphql/operations.js';
	import type { EmployeeFieldsFragment } from '#lib/graphql/generated/graphql.js';
	import { toUiError, type UiError } from '#lib/graphql/errors.js';
	import { initials, roleLabel, seniorityLabel } from '#lib/employees/employee.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const PAGE_SIZE = 25;

	let employees = $state<EmployeeFieldsFragment[]>([]);
	let endCursor = $state<string | null>(null);
	let hasNextPage = $state(false);
	let loading = $state(true);
	let loadingMore = $state(false);
	let error = $state<UiError | null>(null);

	const isAdmin = $derived(auth.claims.roles.includes('admin'));
	const createdId = $derived(page.url.searchParams.get('created'));
	const created = $derived(employees.find((e) => e.id === createdId));

	async function fetchPage(after: string | null) {
		const result = await api()
			.query(EmployeesQuery, { first: PAGE_SIZE, after }, { requestPolicy: 'network-only' })
			.toPromise();
		if (result.error || !result.data) {
			error = result.error
				? toUiError(result.error)
				: { kind: 'server', message: 'Empty response.', fields: {} };
			return;
		}
		const { edges, pageInfo } = result.data.employees;
		const nodes = edges.map((e) => e.node);
		employees = after ? [...employees, ...nodes] : nodes;
		endCursor = pageInfo.endCursor;
		hasNextPage = pageInfo.hasNextPage;
		error = null;
	}

	async function loadMore() {
		loadingMore = true;
		await fetchPage(endCursor);
		loadingMore = false;
	}

	onMount(async () => {
		await fetchPage(null);
		loading = false;
	});
</script>

<svelte:head><title>Employees · Shiftify</title></svelte:head>

<div class="flex flex-col gap-6">
	<div class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">Employees</h1>
			<p class="text-muted-foreground">
				Everyone in your organization{#if !loading && !error}&nbsp;·
					{employees.length}{hasNextPage ? '+' : ''} people{/if}
			</p>
		</div>
		{#if isAdmin}
			<Button href={resolve('/employees/new')}>
				<PlusIcon />
				Add employee
			</Button>
		{/if}
	</div>

	{#if created}
		<Alert.Root class="border-primary/30 bg-primary/5">
			<CircleCheckIcon class="text-primary" />
			<Alert.Title>{created.name} was added</Alert.Title>
			<Alert.Description>
				They'll get an email invitation to sign in to Shiftify.
				{#if data.config.mock}(Mock API: no email is sent.){/if}
			</Alert.Description>
		</Alert.Root>
	{/if}

	{#if error}
		<Alert.Root variant="destructive">
			<CircleAlertIcon />
			<Alert.Title>
				{error.kind === 'forbidden' ? 'No access to employees' : "Couldn't load employees"}
			</Alert.Title>
			<Alert.Description>
				{error.kind === 'forbidden'
					? 'Only admins and managers can see the employee list.'
					: error.message}
			</Alert.Description>
		</Alert.Root>
	{/if}

	{#if loading}
		<div class="flex flex-col gap-3 rounded-xl border bg-background p-4" aria-busy="true">
			{#each { length: 6 }, i (i)}
				<div class="flex items-center gap-3">
					<Skeleton class="size-8 rounded-full" />
					<Skeleton class="h-4 w-48" />
					<Skeleton class="ml-auto h-4 w-24" />
				</div>
			{/each}
		</div>
	{:else if !error && employees.length === 0}
		<Empty.Root class="border bg-background">
			<Empty.Header>
				<Empty.Media variant="icon"><UsersIcon /></Empty.Media>
				<Empty.Title>No employees yet</Empty.Title>
				<Empty.Description>
					{isAdmin ? 'Add the first person to your organization.' : 'An admin adds employees.'}
				</Empty.Description>
			</Empty.Header>
			{#if isAdmin}
				<Empty.Content>
					<Button href={resolve('/employees/new')}><PlusIcon />Add employee</Button>
				</Empty.Content>
			{/if}
		</Empty.Root>
	{:else if !error}
		<div class="overflow-hidden rounded-xl border bg-background">
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<Table.Head class="pl-4">Name</Table.Head>
						<Table.Head>Role</Table.Head>
						<Table.Head>Seniority</Table.Head>
						<Table.Head class="text-right">Hours / week</Table.Head>
						<Table.Head class="pr-4"><span class="sr-only">Availability</span></Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each employees as employee (employee.id)}
						<Table.Row
							class={employee.id === createdId ? 'bg-primary/5' : undefined}
							data-testid="employee-row"
						>
							<Table.Cell class="pl-4">
								<div class="flex items-center gap-3">
									<Avatar.Root class="size-8">
										<Avatar.Fallback class="text-xs">{initials(employee.name)}</Avatar.Fallback>
									</Avatar.Root>
									<div class="flex flex-col">
										<span class="font-medium">{employee.name}</span>
										<span class="text-xs text-muted-foreground">{employee.email}</span>
									</div>
								</div>
							</Table.Cell>
							<Table.Cell>
								<Badge variant={employee.role === 'EMPLOYEE' ? 'outline' : 'secondary'}>
									{roleLabel(employee.role)}
								</Badge>
							</Table.Cell>
							<Table.Cell>{seniorityLabel(employee.seniority)}</Table.Cell>
							<Table.Cell class="text-right tabular-nums">
								{employee.contractHoursPerWeek}
							</Table.Cell>
							<Table.Cell class="pr-4 text-right">
								<Button
									variant="ghost"
									size="sm"
									href={resolve('/employees/[id]/availability', { id: employee.id })}
									aria-label={`Availability of ${employee.name}`}
								>
									<CalendarCheckIcon />
									<span class="hidden lg:inline">Availability</span>
								</Button>
							</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
		{#if hasNextPage}
			<div class="flex justify-center">
				<Button variant="outline" onclick={loadMore} disabled={loadingMore}>
					{#if loadingMore}<Spinner />{/if}
					Load more
				</Button>
			</div>
		{/if}
	{/if}
</div>
