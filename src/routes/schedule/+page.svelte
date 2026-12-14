<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteDate } from 'svelte/reactivity';
	import { auth } from '#lib/auth/auth.svelte.js';
	import { hasAnyRole } from '#lib/auth/claims.js';
	import { api } from '#lib/api.js';
	import { EmployeeAvailabilityQuery, EmployeesQuery } from '#lib/graphql/operations.js';
	import type {
		EmployeeFieldsFragment,
		WeekFieldsFragment
	} from '#lib/graphql/generated/graphql.js';
	import {
		scheduleApi,
		type Assignment,
		type Schedule,
		type Shift,
		type Violation
	} from '#lib/schedule/api.js';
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
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const client = $derived(scheduleApi(data.config));
	const canManage = $derived(hasAnyRole(auth.claims.roles, ['admin', 'manager']));
	const employeeId = $derived(auth.claims.employeeId);
	let schedules = $state<Schedule[]>([]);
	let selectedId = $state('');
	let shifts = $state<Shift[]>([]);
	let assignments = $state<Assignment[]>([]);
	let employees = $state<EmployeeFieldsFragment[]>([]);
	let availabilityByEmployee = $state<Record<string, WeekFieldsFragment | null>>({});
	let loading = $state(true);
	let saving = $state(false);
	let mutatingShift = $state(false);
	let error = $state('');
	let employeeError = $state('');
	const initialPeriodStart = weekStart(new Date());
	let periodStart = $state(initialPeriodStart);
	let periodEnd = $state(addDays(initialPeriodStart, 6));
	let shiftStart = $state(`${initialPeriodStart}T08:00`);
	let shiftEnd = $state(`${initialPeriodStart}T16:00`);
	let peopleNeeded = $state('1');
	let chosenEmployee = $state<Record<string, string>>({});
	let busyShift = $state('');

	const selected = $derived(schedules.find((schedule) => schedule.id === selectedId));
	const days = $derived(selected ? dateRange(selected.period_start, selected.period_end) : []);
	const employeeNames = $derived(
		new Map(employees.map((employee) => [employee.id, employee.name]))
	);
	const ownAssignmentCount = $derived(
		assignments.filter((assignment) => assignment.employee_id === employeeId).length
	);

	function weekStart(date: Date): string {
		const monday = new SvelteDate(date.getFullYear(), date.getMonth(), date.getDate());
		monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
		return dateKey(monday);
	}
	function dateKey(date: Date): string {
		return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
	}
	function addDays(key: string, count: number): string {
		const [year, month, day] = key.split('-').map(Number);
		const date = new Date(year, month - 1, day + count);
		return dateKey(date);
	}
	function dateRange(start: string, end: string): string[] {
		const result: string[] = [];
		for (let key = start; key <= end; key = addDays(key, 1)) result.push(key);
		return result;
	}
	function dateLabel(key: string, weekday = false): string {
		const [year, month, day] = key.split('-').map(Number);
		return new Intl.DateTimeFormat(undefined, {
			weekday: weekday ? 'short' : undefined,
			month: 'short',
			day: 'numeric'
		}).format(new Date(year, month - 1, day));
	}
	function dateTimeLocal(key: string, time: string): string {
		return `${key}T${time}`;
	}
	function withLocalOffset(value: string): string {
		const offset = -new Date(value).getTimezoneOffset();
		const sign = offset >= 0 ? '+' : '-';
		const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0');
		const minutes = String(Math.abs(offset) % 60).padStart(2, '0');
		return `${value}:00${sign}${hours}:${minutes}`;
	}
	function timeLabel(value: string): string {
		return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}
	function slotsForDay(day: string): Shift[] {
		return shifts
			.filter((shift) => dateKey(new Date(shift.starts_at)) === day)
			.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
	}
	function assignmentsForShift(shiftId: string): Assignment[] {
		return assignments.filter((assignment) => assignment.shift_id === shiftId);
	}
	function visibleAssignments(shiftId: string): Assignment[] {
		const list = assignmentsForShift(shiftId);
		return canManage ? list : list.filter((assignment) => assignment.employee_id === employeeId);
	}
	function assignedName(assignment: Assignment): string {
		if (assignment.employee_id === employeeId && !canManage) return 'You';
		return employeeNames.get(assignment.employee_id) ?? 'Employee';
	}
	function availabilityStatus(schedule: Schedule): { label: string; tone: string } {
		if (data.config.mock || new URL(data.config.scheduleUrl).origin === window.location.origin)
			return { label: 'Mock checks only', tone: 'border-amber-300 bg-amber-50 text-amber-950' };
		if (schedule.validation_status === 'unavailable')
			return {
				label: 'Validation unavailable',
				tone: 'border-amber-300 bg-amber-50 text-amber-950'
			};
		if (schedule.validation_status === 'violations')
			return { label: 'Review validation', tone: 'border-amber-300 bg-amber-50 text-amber-950' };
		return {
			label: 'No detected conflicts',
			tone: 'border-emerald-300 bg-emerald-50 text-emerald-950'
		};
	}
	function scheduleViolations(schedule: Schedule): Violation[] {
		return schedule.validation_violations ?? [];
	}
	async function loadSchedules(preferredId?: string) {
		loading = true;
		error = '';
		try {
			schedules = await client.listSchedules();
			selectedId =
				preferredId && schedules.some((schedule) => schedule.id === preferredId)
					? preferredId
					: (schedules[0]?.id ?? '');
			if (selectedId) {
				await loadSelected();
				if (preferredId) startFromSchedule();
			} else {
				shifts = [];
				assignments = [];
			}
		} catch (cause) {
			error = cause instanceof Error ? cause.message : "Couldn't load schedules.";
		} finally {
			loading = false;
		}
	}
	async function loadSelected() {
		if (!selectedId) return;
		const [schedule, currentShifts, currentAssignments] = await Promise.all([
			client.getSchedule(selectedId),
			client.listShifts(selectedId),
			client.listAssignments(selectedId)
		]);
		schedules = schedules.map((item) => (item.id === selectedId ? schedule : item));
		shifts = currentShifts;
		assignments = currentAssignments;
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
	function availabilityLabel(id: string, shift: Shift): string {
		const week = availabilityByEmployee[id];
		if (!week) return 'availability unknown';
		const start = new Date(shift.starts_at);
		const end = new Date(shift.ends_at);
		const startKey = dateKey(start);
		const endKey = dateKey(end);
		let unavailable = false;
		let preferNot = false;
		let prefer = false;
		for (let key = startKey; key <= endKey; key = addDays(key, 1)) {
			const [year, month, day] = key.split('-').map(Number);
			const date = new Date(year, month - 1, day);
			const weekday = [
				'SUNDAY',
				'MONDAY',
				'TUESDAY',
				'WEDNESDAY',
				'THURSDAY',
				'FRIDAY',
				'SATURDAY'
			][date.getDay()];
			const from = key === startKey ? start.getHours() * 60 + start.getMinutes() : 0;
			const to = key === endKey ? end.getHours() * 60 + end.getMinutes() : 1440;
			for (const slot of week.slots) {
				if (slot.day !== weekday) continue;
				const slotStart = toMinutes(slot.start);
				const slotEnd = slot.end === '24:00' ? 1440 : toMinutes(slot.end);
				if (from >= slotEnd || to <= slotStart) continue;
				if (slot.kind === 'UNAVAILABLE') unavailable = true;
				else if (slot.kind === 'PREFER_NOT') preferNot = true;
				else if (slot.kind === 'PREFER') prefer = true;
			}
		}
		if (unavailable) return 'unavailable';
		if (preferNot) return 'prefer not';
		if (prefer) return 'prefers this time';
		return week.slots.length ? 'no restriction' : 'no availability set';
	}
	function toMinutes(value: string): number {
		if (value === '24:00') return 1440;
		const [hours, minutes] = value.split(':').map(Number);
		return hours * 60 + minutes;
	}
	async function createSchedule() {
		saving = true;
		error = '';
		try {
			const schedule = await client.createSchedule(periodStart, periodEnd);
			await loadSchedules(schedule.id);
			startFromSchedule();
		} catch (cause) {
			error = cause instanceof Error ? cause.message : "Couldn't create the schedule.";
		} finally {
			saving = false;
		}
	}
	async function addShift() {
		if (!selected) return;
		mutatingShift = true;
		error = '';
		try {
			await client.addShift(
				selected.id,
				withLocalOffset(shiftStart),
				withLocalOffset(shiftEnd),
				Number(peopleNeeded)
			);
			await loadSchedules(selected.id);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : "Couldn't add the shift.";
		} finally {
			mutatingShift = false;
		}
	}
	async function assign(shift: Shift) {
		const employee = chosenEmployee[shift.id];
		const slot = shift.slots[0];
		if (!selected || !employee || !slot) return;
		busyShift = shift.id;
		error = '';
		try {
			await client.assign(selected.id, shift.id, slot.position_id, employee);
			await loadSchedules(selected.id);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : "Couldn't assign this employee.";
		} finally {
			busyShift = '';
		}
	}
	async function removeAssignment(assignmentId: string) {
		if (!selected) return;
		busyShift = assignmentId;
		error = '';
		try {
			await client.removeAssignment(selected.id, assignmentId);
			await loadSchedules(selected.id);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : "Couldn't remove this assignment.";
		} finally {
			busyShift = '';
		}
	}
	function selectSchedule(id: string) {
		selectedId = id;
		void loadSchedules(id).then(startFromSchedule);
	}
	function startFromSchedule() {
		if (!selected) return;
		shiftStart = dateTimeLocal(selected.period_start, '08:00');
		shiftEnd = dateTimeLocal(selected.period_start, '16:00');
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
				<CalendarDaysIcon />{dateLabel(selected.period_start)} – {dateLabel(selected.period_end)}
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
	{#if data.config.mock || new URL(data.config.scheduleUrl).origin === window.location.origin}
		<Alert.Root class="border-amber-300 bg-amber-50 text-amber-950">
			<CircleAlertIcon />
			<Alert.Title>Local mock schedule</Alert.Title>
			<Alert.Description>
				Drafts are saved in this browser. Availability labels come from the BFF mock; legal
				validation and publishing are simulated or unavailable.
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

				{#if selected?.status === 'draft'}
					<Card.Root>
						<Card.Header>
							<Card.Title>Add a shift</Card.Title>
							<Card.Description>
								Set the local start and end; employee options show their saved weekly availability.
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
								{dateLabel(schedule.period_start)} – {dateLabel(schedule.period_end)} · {schedule.status}
							</option>
						{/each}
					</NativeSelect.Root>
					{#if selected}<Badge variant="outline" class="capitalize">{selected.status}</Badge>{/if}
				</div>
				{#if canManage && selected}
					<Badge variant="outline" class={availabilityStatus(selected).tone}>
						{#if selected.validation_status === 'valid'}<CircleCheckIcon />{:else}<CircleAlertIcon
							/>{/if}
						{availabilityStatus(selected).label}
					</Badge>
				{/if}
			</div>

			{#if canManage && !data.config.mock && new URL(data.config.scheduleUrl).origin !== window.location.origin && selected && scheduleViolations(selected).length > 0}
				<Alert.Root variant="destructive">
					<CircleAlertIcon />
					<Alert.Title>Review the schedule checks</Alert.Title>
					<Alert.Description>
						<ul class="list-disc space-y-1 pl-4">
							{#each scheduleViolations(selected) as violation, i (`${violation.rule_id}-${i}`)}
								<li>
									{violation.message}{#if !violation.hard}
										<span class="text-amber-700">(warning)</span>{/if}
								</li>
							{/each}
						</ul>
					</Alert.Description>
				</Alert.Root>
			{/if}

			{#if !canManage && selected && selected.validation_status === 'unavailable'}
				<Alert.Root>
					<CircleAlertIcon />
					<Alert.Title>Schedule checks are unavailable</Alert.Title>
					<Alert.Description>
						Some schedule information may be incomplete while the rules service is offline.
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
									{#if slotsForDay(day).length === 0 && canManage}
										<Empty.Root class="min-h-44 p-4">
											<Empty.Header>
												<Empty.Title class="text-sm">No shifts</Empty.Title>
												<Empty.Description>
													Add a shift to start filling the week.
												</Empty.Description>
											</Empty.Header>
										</Empty.Root>
									{/if}
									{#each slotsForDay(day) as shift (shift.id)}
										{@const slot = shift.slots[0]}
										{@const shiftAssignments = assignmentsForShift(shift.id)}
										<div
											class="rounded-lg border bg-card p-3 shadow-xs"
											data-testid="schedule-shift"
										>
											<div class="flex items-start justify-between gap-2">
												<div>
													<p class="flex items-center gap-1.5 font-medium">
														<Clock3Icon class="size-3.5 text-primary" />{timeLabel(
															shift.starts_at
														)}–{timeLabel(shift.ends_at)}
													</p>
													<p class="mt-1 text-xs text-muted-foreground">
														{shiftAssignments.length}/{slot?.count ?? 0} assigned
													</p>
												</div>
												{#if canManage && selected?.status === 'draft'}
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
															{#if canManage && selected?.status === 'draft'}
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
											{#if canManage && selected?.status === 'draft' && shiftAssignments.length < (slot?.count ?? 0)}
												<div class="mt-3 flex gap-1.5">
													<NativeSelect.Root
														class="min-w-0 flex-1"
														bind:value={chosenEmployee[shift.id]}
														aria-label="Choose an employee"
													>
														<option value="">Choose employee</option>
														{#each employees.filter((person) => !shiftAssignments.some((item) => item.employee_id === person.id)) as employee (employee.id)}
															<option
																value={employee.id}
																disabled={availabilityLabel(employee.id, shift) === 'unavailable'}
															>
																{employee.name} · {availabilityLabel(employee.id, shift)}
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
					Publishing is not available yet. Availability labels are informational; schedule
					validation is reported by the rules service when it is available.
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
