<script lang="ts">
	import { onMount } from 'svelte';
	import { auth } from '#lib/auth/auth.svelte.js';
	import { hasAnyRole } from '#lib/auth/claims.js';
	import { api } from '#lib/api.js';
	import { toUiError } from '#lib/graphql/errors.js';
	import {
		AddShiftMutation,
		AssignEmployeeMutation,
		CreateScheduleMutation,
		EmployeeAvailabilityQuery,
		EmployeesQuery,
		ScheduleQuery,
		SchedulesQuery,
		UnassignEmployeeMutation
	} from '#lib/graphql/operations.js';
	import type {
		AssignmentFieldsFragment,
		EmployeeFieldsFragment,
		ScheduleFieldsFragment,
		ShiftFieldsFragment,
		ValidationFieldsFragment,
		WeekFieldsFragment
	} from '#lib/graphql/generated/graphql.js';
	import {
		ANY_POSITION,
		ORG_ZONE,
		addDays,
		availabilityFit,
		dateRange,
		inZone,
		mondayOf,
		zonedIso
	} from '#lib/schedule/planner.js';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import Clock3Icon from '@lucide/svelte/icons/clock-3';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import Trash2Icon from '@lucide/svelte/icons/trash-2';
	import type { CombinedError } from '@urql/core';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const canManage = $derived(hasAnyRole(auth.claims.roles, ['admin', 'manager']));
	const employeeId = $derived(auth.claims.employeeId);
	let schedules = $state<ScheduleFieldsFragment[]>([]);
	let selectedId = $state('');
	let shifts = $state<ShiftFieldsFragment[]>([]);
	let assignments = $state<AssignmentFieldsFragment[]>([]);
	let employees = $state<EmployeeFieldsFragment[]>([]);
	let availabilityByEmployee = $state<Record<string, WeekFieldsFragment | null>>({});
	let loading = $state(true);
	let saving = $state(false);
	let mutatingShift = $state(false);
	let error = $state('');
	let employeeError = $state('');
	const thisMonday = mondayOf(inZone(new Date()).date);
	let periodStart = $state(thisMonday);
	let periodEnd = $state(addDays(thisMonday, 6));
	let shiftStart = $state(`${thisMonday}T08:00`);
	let shiftEnd = $state(`${thisMonday}T16:00`);
	let peopleNeeded = $state('1');
	let chosenEmployee = $state<Record<string, string>>({});
	let busyShift = $state('');

	const selected = $derived(schedules.find((schedule) => schedule.id === selectedId));
	const days = $derived(selected ? dateRange(selected.periodStart, selected.periodEnd) : []);
	const employeeNames = $derived(
		new Map(employees.map((employee) => [employee.id, employee.name]))
	);
	const ownAssignmentCount = $derived(
		assignments.filter((assignment) => assignment.employeeId === employeeId).length
	);

	/** One message for a failed request: a field's message if one input is at fault, else the error's. */
	function messageOf(cause: CombinedError): string {
		const ui = toUiError(cause);
		return Object.values(ui.fields)[0] ?? ui.message;
	}
	function dateLabel(date: string, weekday = false): string {
		const [year, month, day] = date.split('-').map(Number);
		return new Intl.DateTimeFormat(undefined, {
			weekday: weekday ? 'short' : undefined,
			month: 'short',
			day: 'numeric',
			timeZone: 'UTC'
		}).format(new Date(Date.UTC(year, month - 1, day)));
	}
	function shiftsForDay(day: string): ShiftFieldsFragment[] {
		return shifts
			.filter((shift) => inZone(shift.startsAt).date === day)
			.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
	}
	function assignmentsForShift(shiftId: string): AssignmentFieldsFragment[] {
		return assignments.filter((assignment) => assignment.shiftId === shiftId);
	}
	function visibleAssignments(shiftId: string): AssignmentFieldsFragment[] {
		const list = assignmentsForShift(shiftId);
		return canManage ? list : list.filter((assignment) => assignment.employeeId === employeeId);
	}
	function assignedName(assignment: AssignmentFieldsFragment): string {
		if (assignment.employeeId === employeeId && !canManage) return 'You';
		return employeeNames.get(assignment.employeeId) ?? 'Employee';
	}
	function validationBadge(validation: ValidationFieldsFragment): { label: string; tone: string } {
		const amber = 'border-amber-300 bg-amber-50 text-amber-950';
		if (validation.status === 'UNAVAILABLE') return { label: 'Checks unavailable', tone: amber };
		if (!validation.canPublish) return { label: 'Rule violations', tone: amber };
		if (validation.status === 'VIOLATIONS') return { label: 'Warnings only', tone: amber };
		return {
			label: 'No rule violations',
			tone: 'border-emerald-300 bg-emerald-50 text-emerald-950'
		};
	}
	function fitLabel(id: string, shift: ShiftFieldsFragment): string {
		const fit = availabilityFit(availabilityByEmployee[id], shift.startsAt, shift.endsAt);
		if (fit === null) return 'availability unknown';
		if (fit === 'not set') return 'no availability set';
		if (fit === 'prefers') return 'prefers this time';
		return fit;
	}
	/** Replace the selected schedule in the list with what an edit answered. */
	function applyValidation(version: number, validation: ValidationFieldsFragment) {
		schedules = schedules.map((item) =>
			item.id === selectedId ? { ...item, version, validation } : item
		);
	}
	async function loadSchedules(preferredId?: string) {
		loading = true;
		error = '';
		const result = await api()
			.query(SchedulesQuery, {}, { requestPolicy: 'network-only' })
			.toPromise();
		if (!result.data) {
			error = result.error ? messageOf(result.error) : "Couldn't load schedules.";
			loading = false;
			return;
		}
		schedules = result.data.schedules;
		selectedId =
			preferredId && schedules.some((schedule) => schedule.id === preferredId)
				? preferredId
				: (schedules[0]?.id ?? '');
		await loadSelected();
		loading = false;
	}
	async function loadSelected() {
		if (!selectedId) {
			shifts = [];
			assignments = [];
			return;
		}
		const result = await api()
			.query(ScheduleQuery, { id: selectedId }, { requestPolicy: 'network-only' })
			.toPromise();
		const schedule = result.data?.schedule;
		if (!schedule) {
			error = result.error ? messageOf(result.error) : 'This schedule is no longer available.';
			return;
		}
		const { shifts: loadedShifts, assignments: loadedAssignments, ...fields } = schedule;
		schedules = schedules.map((item) => (item.id === selectedId ? fields : item));
		shifts = loadedShifts;
		assignments = loadedAssignments;
		startFromSchedule();
	}
	async function loadEmployees() {
		const result = await api()
			.query(EmployeesQuery, { first: 100, after: null }, { requestPolicy: 'network-only' })
			.toPromise();
		if (!result.data) {
			employeeError =
				'Employee names and availability could not be loaded. You can still add shifts.';
			return;
		}
		employees = result.data.employees.edges.map((edge) => edge.node);
		const weeks = await Promise.all(
			employees.map(async (employee) => {
				const week = await api()
					.query(
						EmployeeAvailabilityQuery,
						{ employeeId: employee.id },
						{ requestPolicy: 'network-only' }
					)
					.toPromise();
				return [employee.id, week.data?.employeeAvailability ?? null] as const;
			})
		);
		availabilityByEmployee = Object.fromEntries(weeks);
		if (weeks.some(([, week]) => week === null))
			employeeError =
				'Some availability could not be loaded. Check before assigning those employees.';
	}
	async function createSchedule() {
		saving = true;
		error = '';
		const result = await api()
			.mutation(CreateScheduleMutation, { input: { periodStart, periodEnd } })
			.toPromise();
		if (result.data) await loadSchedules(result.data.createSchedule.id);
		else if (result.error) error = messageOf(result.error);
		saving = false;
	}
	async function addShift() {
		if (!selected) return;
		mutatingShift = true;
		error = '';
		const result = await api()
			.mutation(AddShiftMutation, {
				scheduleId: selected.id,
				input: {
					startsAt: zonedIso(shiftStart),
					endsAt: zonedIso(shiftEnd),
					slots: [{ positionId: ANY_POSITION, count: Number(peopleNeeded) }]
				}
			})
			.toPromise();
		if (result.data) {
			const change = result.data.addShift;
			shifts = [...shifts, change.shift];
			applyValidation(change.version, change.validation);
		} else if (result.error) {
			error = messageOf(result.error);
		}
		mutatingShift = false;
	}
	async function assign(shift: ShiftFieldsFragment) {
		const employee = chosenEmployee[shift.id];
		const slot = shift.slots[0];
		if (!selected || !employee || !slot) return;
		busyShift = shift.id;
		error = '';
		const result = await api()
			.mutation(AssignEmployeeMutation, {
				scheduleId: selected.id,
				shiftId: shift.id,
				positionId: slot.positionId,
				employeeId: employee
			})
			.toPromise();
		if (result.data) {
			const change = result.data.assignEmployee;
			assignments = [...assignments, change.assignment];
			applyValidation(change.version, change.validation);
			chosenEmployee[shift.id] = '';
		} else if (result.error) {
			error = messageOf(result.error);
		}
		busyShift = '';
	}
	async function removeAssignment(assignmentId: string) {
		if (!selected) return;
		busyShift = assignmentId;
		error = '';
		const result = await api()
			.mutation(UnassignEmployeeMutation, { scheduleId: selected.id, assignmentId })
			.toPromise();
		if (result.data) {
			const change = result.data.unassignEmployee;
			assignments = assignments.filter((item) => item.id !== change.assignment.id);
			applyValidation(change.version, change.validation);
		} else if (result.error) {
			error = messageOf(result.error);
		}
		busyShift = '';
	}
	function selectSchedule(id: string) {
		selectedId = id;
		void loadSelected();
	}
	function startFromSchedule() {
		if (!selected) return;
		shiftStart = `${selected.periodStart}T08:00`;
		shiftEnd = `${selected.periodStart}T16:00`;
	}

	onMount(() => {
		void Promise.all([loadSchedules(), canManage ? loadEmployees() : Promise.resolve()]);
	});
</script>

<svelte:head><title>Schedule · Shiftify</title></svelte:head>

<div class="flex flex-col gap-6">
	<div class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">Schedule</h1>
			<p class="text-muted-foreground">
				{canManage
					? 'Plan the week around your team’s saved availability.'
					: 'Your published shifts for the week.'}
			</p>
		</div>
		{#if selected}
			<Badge variant="outline" class="gap-1.5">
				<CalendarDaysIcon />{dateLabel(selected.periodStart)} – {dateLabel(selected.periodEnd)}
			</Badge>
		{/if}
	</div>

	{#if error}
		<Alert.Root variant="destructive">
			<CircleAlertIcon />
			<Alert.Title>Schedule couldn’t be updated</Alert.Title>
			<Alert.Description>{error}</Alert.Description>
		</Alert.Root>
	{/if}
	{#if data.config.mock}
		<Alert.Root class="border-amber-300 bg-amber-50 text-amber-950">
			<CircleAlertIcon />
			<Alert.Title>Mock data</Alert.Title>
			<Alert.Description>
				Drafts are saved in this browser by the mock bff, which checks only the default rules.
			</Alert.Description>
		</Alert.Root>
	{/if}

	{#if loading}
		<div class="flex flex-col gap-3" aria-busy="true">
			<Skeleton class="h-12 w-full" />
			<Skeleton class="h-72 w-full rounded-xl" />
		</div>
	{:else}
		{#if canManage}
			<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,0.8fr)]">
				<Card.Root>
					<Card.Header>
						<Card.Title>Create a weekly draft</Card.Title>
						<Card.Description>
							Start with a company-wide week. Departments can be added later.
						</Card.Description>
					</Card.Header>
					<Card.Content class="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
						<div class="grid gap-1.5">
							<Label for="period-start">Week starts</Label><Input
								id="period-start"
								type="date"
								bind:value={periodStart}
								onchange={() => (periodEnd = addDays(periodStart, 6))}
							/>
						</div>
						<div class="grid gap-1.5">
							<Label for="period-end">Week ends</Label><Input
								id="period-end"
								type="date"
								bind:value={periodEnd}
							/>
						</div>
						<Button
							onclick={createSchedule}
							disabled={saving || !periodStart || !periodEnd || periodEnd < periodStart}
						>
							{#if saving}<Spinner />{:else}<PlusIcon />{/if}Create draft
						</Button>
					</Card.Content>
				</Card.Root>

				{#if selected?.status === 'DRAFT'}
					<Card.Root>
						<Card.Header>
							<Card.Title>Add a shift</Card.Title>
							<Card.Description>
								Times are in the organization’s zone ({ORG_ZONE}); employee options show their saved
								weekly availability.
							</Card.Description>
							{#if employeeError}<p class="text-xs text-amber-800">{employeeError}</p>{/if}
						</Card.Header>
						<Card.Content class="grid gap-3 sm:grid-cols-2">
							<div class="grid gap-1.5">
								<Label for="shift-start">Starts</Label><Input
									id="shift-start"
									type="datetime-local"
									bind:value={shiftStart}
								/>
							</div>
							<div class="grid gap-1.5">
								<Label for="shift-end">Ends</Label><Input
									id="shift-end"
									type="datetime-local"
									bind:value={shiftEnd}
								/>
							</div>
							<div class="grid gap-1.5">
								<Label for="people-needed">People needed</Label><Input
									id="people-needed"
									type="number"
									min="1"
									max="50"
									bind:value={peopleNeeded}
								/>
							</div>
							<div class="flex items-end">
								<Button
									class="w-full"
									onclick={addShift}
									disabled={mutatingShift || !shiftStart || !shiftEnd || Number(peopleNeeded) < 1}
								>
									{#if mutatingShift}<Spinner />{:else}<PlusIcon />{/if}Add shift
								</Button>
							</div>
							<Button
								variant="ghost"
								size="sm"
								class="sm:col-span-2 sm:justify-self-start"
								onclick={startFromSchedule}
							>
								Use first day of this week
							</Button>
						</Card.Content>
					</Card.Root>
				{/if}
			</div>
		{/if}

		{#if schedules.length > 0}
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div class="flex items-center gap-3">
					<Label for="schedule-select" class="sr-only">Choose schedule</Label>
					<NativeSelect.Root
						id="schedule-select"
						value={selectedId}
						onchange={(event: Event & { currentTarget: HTMLSelectElement }) =>
							selectSchedule(event.currentTarget.value)}
						aria-label="Choose schedule"
					>
						{#each schedules as schedule (schedule.id)}
							<option value={schedule.id}>
								{dateLabel(schedule.periodStart)} – {dateLabel(schedule.periodEnd)} · {schedule.status.toLowerCase()}
							</option>
						{/each}
					</NativeSelect.Root>
					{#if selected}<Badge variant="outline" class="capitalize">
							{selected.status.toLowerCase()}
						</Badge>{/if}
				</div>
				{#if canManage && selected}
					<Badge variant="outline" class={validationBadge(selected.validation).tone}>
						{#if selected.validation.status === 'VALID'}<CircleCheckIcon />{:else}<CircleAlertIcon
							/>{/if}
						{validationBadge(selected.validation).label}
					</Badge>
				{/if}
			</div>

			{#if canManage && selected && selected.validation.violations.length > 0}
				<Alert.Root variant={selected.validation.canPublish ? 'default' : 'destructive'}>
					<CircleAlertIcon />
					<Alert.Title>Review the schedule checks</Alert.Title>
					<Alert.Description>
						<ul class="list-disc space-y-1 pl-4">
							{#each selected.validation.violations as violation, i (`${violation.ruleId}-${i}`)}
								<li>
									<span class="font-medium">
										{employeeNames.get(violation.employeeId) ?? 'Employee'}:
									</span>
									{violation.message}{#if !violation.hard}
										<span class="text-amber-700">(warning)</span>{/if}
								</li>
							{/each}
						</ul>
					</Alert.Description>
				</Alert.Root>
			{/if}

			{#if canManage && selected && selected.validation.status === 'UNAVAILABLE'}
				<Alert.Root class="border-amber-300 bg-amber-50 text-amber-950">
					<CircleAlertIcon />
					<Alert.Title>Rule checks are unavailable</Alert.Title>
					<Alert.Description>
						Your changes are saved, but the rules service couldn’t check them. They are checked
						again with your next change.
					</Alert.Description>
				</Alert.Root>
			{/if}

			<div class="overflow-hidden rounded-xl border bg-background">
				<div class="overflow-x-auto">
					<div
						class="grid min-w-[980px]"
						style={`grid-template-columns: repeat(${Math.max(days.length, 1)}, minmax(140px, 1fr))`}
					>
						{#each days as day (day)}
							<section class="min-h-64 border-r last:border-r-0">
								<header class="border-b bg-muted/40 px-3 py-3">
									<p class="text-xs font-medium text-muted-foreground uppercase">
										{dateLabel(day, true)}
									</p>
									<p class="mt-0.5 font-semibold">{dateLabel(day)}</p>
								</header>
								<div class="flex flex-col gap-2 p-2">
									{#if shiftsForDay(day).length === 0 && canManage}
										<Empty.Root class="min-h-44 p-4">
											<Empty.Header>
												<Empty.Title class="text-sm">No shifts</Empty.Title>
												<Empty.Description>
													Add a shift to start filling the week.
												</Empty.Description>
											</Empty.Header>
										</Empty.Root>
									{/if}
									{#each shiftsForDay(day) as shift (shift.id)}
										{@const slot = shift.slots[0]}
										{@const shiftAssignments = assignmentsForShift(shift.id)}
										<div
											class="rounded-lg border bg-card p-3 shadow-xs"
											data-testid="schedule-shift"
										>
											<div class="flex items-start justify-between gap-2">
												<div>
													<p class="flex items-center gap-1.5 font-medium">
														<Clock3Icon class="size-3.5 text-primary" />{inZone(shift.startsAt)
															.time}–{inZone(shift.endsAt).time}
													</p>
													<p class="mt-1 text-xs text-muted-foreground">
														{shiftAssignments.length}/{slot?.count ?? 0} assigned
													</p>
												</div>
												{#if canManage && selected?.status === 'DRAFT'}
													<Badge
														variant={shiftAssignments.length >= (slot?.count ?? 0)
															? 'secondary'
															: 'outline'}
													>
														{shiftAssignments.length >= (slot?.count ?? 0) ? 'Filled' : 'Open'}
													</Badge>
												{/if}
											</div>
											{#if visibleAssignments(shift.id).length > 0}
												<ul class="mt-3 flex flex-col gap-1.5">
													{#each visibleAssignments(shift.id) as assignment (assignment.id)}
														<li
															class="flex items-center justify-between gap-2 rounded-md bg-muted/60 px-2 py-1.5 text-xs"
														>
															<span class="truncate font-medium">{assignedName(assignment)}</span>
															{#if canManage && selected?.status === 'DRAFT'}
																<Button
																	variant="ghost"
																	size="icon-xs"
																	aria-label={`Remove ${assignedName(assignment)}`}
																	disabled={busyShift === assignment.id}
																	onclick={() => removeAssignment(assignment.id)}
																>
																	<Trash2Icon />
																</Button>
															{/if}
														</li>
													{/each}
												</ul>
											{:else if !canManage}
												<p class="mt-3 text-xs text-muted-foreground">No shift assigned to you.</p>
											{/if}
											{#if canManage && selected?.status === 'DRAFT' && shiftAssignments.length < (slot?.count ?? 0)}
												<div class="mt-3 flex gap-1.5">
													<NativeSelect.Root
														class="min-w-0 flex-1"
														bind:value={chosenEmployee[shift.id]}
														aria-label="Choose an employee"
													>
														<option value="">Choose employee</option>
														{#each employees.filter((person) => !shiftAssignments.some((item) => item.employeeId === person.id)) as employee (employee.id)}
															<option value={employee.id}>
																{employee.name} · {fitLabel(employee.id, shift)}
															</option>
														{/each}
													</NativeSelect.Root>
													<Button
														size="icon"
														aria-label="Assign employee"
														disabled={!chosenEmployee[shift.id] ||
															busyShift === shift.id ||
															employees.length === 0}
														onclick={() => assign(shift)}
													>
														{#if busyShift === shift.id}<Spinner />{:else}<PlusIcon />{/if}
													</Button>
												</div>
											{/if}
										</div>
									{/each}
								</div>
							</section>
						{/each}
					</div>
				</div>
			</div>
			{#if canManage}
				<p class="text-sm text-muted-foreground">
					Publishing is not available yet. Availability labels are hints; the rules service decides
					what is a violation.
				</p>
			{:else if ownAssignmentCount === 0}
				<p class="text-sm text-muted-foreground">
					This published week has no shifts assigned to your account.
				</p>
			{/if}
		{:else if !canManage}
			<Empty.Root class="border bg-background">
				<Empty.Header>
					<Empty.Media variant="icon"><CalendarDaysIcon /></Empty.Media>
					<Empty.Title>No published schedule yet</Empty.Title>
					<Empty.Description>Your manager’s approved shifts will appear here.</Empty.Description>
				</Empty.Header>
			</Empty.Root>
		{:else}
			<Empty.Root class="border bg-background">
				<Empty.Header>
					<Empty.Media variant="icon"><CalendarDaysIcon /></Empty.Media>
					<Empty.Title>Create your first draft</Empty.Title>
					<Empty.Description>
						Choose a week above, then add shifts and employees as the plan takes shape.
					</Empty.Description>
				</Empty.Header>
			</Empty.Root>
		{/if}
	{/if}
</div>
