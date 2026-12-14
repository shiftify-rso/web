<script lang="ts">
	import { CalendarDays, Search, UsersRound } from '@lucide/svelte';
	import { getContext, onMount } from 'svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import WeeklyAvailabilityGrid from '#lib/components/availability/WeeklyAvailabilityGrid.svelte';
	import { apiFetch } from '#lib/api/client.js';
	import { SESSION_KEY, type AuthState } from '#lib/auth/session.svelte.js';
	import { weekFromApi, type AvailabilityResponse } from '#lib/availability/api.js';
	import { KIND_LABELS, WEEKDAYS, emptyWeek, type WeeklyAvailability } from '#lib/availability/types.js';

	type Employee = { id: string; name: string; role: string; initials: string; color: string };
	type EmployeePage = { items: { id: string; name: string; role: string }[]; next_cursor: string | null; has_more: boolean };
	const session = getContext<AuthState>(SESSION_KEY);
	let employees: Employee[] = $state([]);
	let teammateWeeks: Record<string, WeeklyAvailability> = $state({});
	let loading = $state(true);
	let error = $state('');
	let selectedId = $state('');
	let searchTerm = $state('');
	let selectedEmployee = $derived(employees.find((employee) => employee.id === selectedId) ?? null);
	let selectedWeek = $derived(selectedEmployee ? teammateWeeks[selectedEmployee.id] : emptyWeek());
	let visibleEmployees = $derived(employees.filter((employee) => employee.name.toLowerCase().includes(searchTerm.toLowerCase())));
	let visibleSlots = $derived(visibleEmployees.flatMap((employee) => Object.values(teammateWeeks[employee.id]).flat()));
	let preferredCount = $derived(visibleSlots.filter((slot) => slot.kind === 'prefer').length);
	let unavailableCount = $derived(visibleSlots.filter((slot) => slot.kind === 'unavailable').length);

	onMount(() => void loadTeam());

	async function loadTeam() {
		loading = true;
		error = '';
		try {
			if (session.role !== 'admin' || !session.client) throw new Error('Only administrators can view the organization directory right now.');
			const directory = await apiFetch(session.client, '/api/staff/v1/employees?limit=50');
			const employeePage = (await directory.json()) as EmployeePage;
			if (employeePage.has_more) throw new Error('This organization has more than 50 employees; load the directory pages before viewing the whole team.');
			employees = employeePage.items.map((employee, index) => ({
				...employee,
				initials: employee.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase(),
				color: ['violet', 'blue', 'peach'][index % 3]
			}));
			const results: Record<string, WeeklyAvailability> = {};
			let nextIndex = 0;
			const workers = Array.from({ length: Math.min(8, employees.length) }, async () => {
				while (nextIndex < employees.length) {
					const employee = employees[nextIndex];
					nextIndex += 1;
					if (!employee) return;
					const response = await apiFetch(session.client!, `/api/availability/v1/availability/employees/${encodeURIComponent(employee.id)}`);
					const data = (await response.json()) as AvailabilityResponse;
					results[employee.id] = weekFromApi(data.slots);
				}
			});
			await Promise.all(workers);
			teammateWeeks = results;
			selectedId = employees[0]?.id ?? '';
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Could not load team availability.';
		} finally {
			loading = false;
		}
	}
</script>

<section class="page-heading">
	<div>
		<div class="eyebrow"><span class="eyebrow-line"></span> TEAM PLANNING</div>
		<h1>Team availability</h1>
		<p class="page-subtitle">Compare everyone’s preferred and unavailable times across the week.</p>
	</div>
	<div class="week-label"><CalendarDays size={16} /><span>Recurring weekly view</span></div>
</section>

<div class="preview-notice" role="status">
	<span class="notice-icon"><UsersRound size={16} /></span>
		<div><strong>Live team data</strong><span>Employee records come from staff; availability is read from the availability service.</span></div>
		<Badge variant="outline">Connected</Badge>
</div>

{#if loading}<p class="load-state" role="status">Loading employees and weekly availability…</p>{/if}
{#if error}<div class="error-state" role="alert"><span>{error}</span><button onclick={() => void loadTeam()}>Retry</button></div>{/if}

{#if !loading && !error}
<section class="overview-card">
	<div class="overview-toolbar">
		<div class="overview-title"><div><h2>Weekly team overview</h2><p>Choose an employee to inspect their half-hour pattern below.</p></div><Badge variant="outline">{visibleEmployees.length} employees</Badge></div>
		<label class="search-box"><Search size={15} /><input placeholder="Search people" bind:value={searchTerm} aria-label="Search employees" /></label>
	</div>

	<div class="legend">
		<span><i class="prefer"></i>{KIND_LABELS.prefer}</span>
		<span><i class="prefer_not"></i>{KIND_LABELS.prefer_not}</span>
		<span><i class="unavailable"></i>{KIND_LABELS.unavailable}</span>
	</div>

	<div class="table-scroll" role="region" aria-label="Weekly availability for all employees">
		<table>
			<thead><tr><th class="employee-column">Employee</th>{#each WEEKDAYS as day (day.key)}<th>{day.short}</th>{/each}</tr></thead>
			<tbody>
				{#each visibleEmployees as employee (employee.id)}
					<tr class:chosen={selectedId === employee.id}>
						<th class="employee-column employee-cell" scope="row">
							<button class="employee-select" aria-pressed={selectedId === employee.id} onclick={() => (selectedId = employee.id)}>
								<span class={`employee-avatar ${employee.color}`}>{employee.initials}</span>
								<span class="employee-name"><strong>{employee.name}</strong><small>{employee.role}</small></span>
							</button>
						</th>
						{#each WEEKDAYS as day (day.key)}
							<td>
								<div class="day-ranges">
									{#each (teammateWeeks[employee.id]?.[day.key] ?? []) as slot (slot.id)}
										<div class={`range-chip ${slot.kind}`} title={`${KIND_LABELS[slot.kind]} ${slot.start}–${slot.end}`}>
											<strong>{slot.start}<span>–</span>{slot.end}</strong>
											<small>{KIND_LABELS[slot.kind]}</small>
										</div>
									{:else}
										<span class="open-label">No preference</span>
									{/each}
								</div>
							</td>
						{/each}
					</tr>
				{:else}
					<tr><td class="no-results" colspan="8">No employees match your search.</td></tr>
				{/each}
			</tbody>
		</table>
	</div>

	<div class="overview-footer"><span><i class="prefer"></i>{preferredCount} preferred blocks</span><span><i class="unavailable"></i>{unavailableCount} unavailable blocks</span><span class="footer-note">No preference means flexible; it does not mean unavailable.</span></div>
</section>

<section class="detail-card">
	{#if selectedEmployee}
	<div class="detail-heading">
		<div class="person-heading">
			<span class={`employee-avatar large ${selectedEmployee.color}`}>{selectedEmployee.initials}</span>
			<div><div class="person-title"><h2>{selectedEmployee.name}</h2><Badge variant="outline">{selectedEmployee.role}</Badge></div><p>Detailed weekly pattern · half-hour increments</p></div>
		</div>
		<Button variant="outline" class="readonly-button" disabled><CalendarDays size={15} /> Read only</Button>
	</div>
	<WeeklyAvailabilityGrid value={selectedWeek} editable={false} />
	{:else}
		<p class="empty-team">No employees have been added to this organization yet.</p>
	{/if}
</section>
{/if}

<style>
	.page-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 1.5rem; margin: 0.15rem 0 1.55rem; }
	.eyebrow { display: flex; align-items: center; gap: 0.45rem; color: #818999; font-size: 0.61rem; font-weight: 750; letter-spacing: 0.13em; }
	.eyebrow-line { width: 1rem; height: 2px; border-radius: 5px; background: #d58d5d; }
	h1 { margin: 0.55rem 0 0.35rem; color: #202532; font-size: clamp(1.7rem, 3vw, 2.25rem); font-weight: 700; letter-spacing: -0.055em; line-height: 1.1; }
	.page-subtitle { margin: 0; color: #798190; font-size: 0.88rem; }
	.week-label { display: flex; align-items: center; gap: 0.45rem; color: #687080; font-size: 0.69rem; }
	.preview-notice { display: flex; align-items: center; gap: 0.7rem; margin-bottom: 1rem; border: 1px solid #e3e7f0; border-radius: 0.85rem; background: #f1f3f9; padding: 0.7rem 0.85rem; }
	.notice-icon { width: 1.8rem; height: 1.8rem; flex: 0 0 auto; display: grid; place-items: center; border-radius: 0.55rem; background: #e5e9f4; color: #43557f; }
	.preview-notice div { display: grid; gap: 0.1rem; }
	.preview-notice strong { color: #3d4968; font-size: 0.72rem; }
	.preview-notice span { color: #747d90; font-size: 0.68rem; }
	.preview-notice :global(.badge) { margin-left: auto; border-color: #dce1ec; background: #fff; color: #68738c; font-size: 0.62rem; }
	.load-state,.empty-team { margin: 0 0 1rem; border: 1px solid #e8ebef; border-radius: 0.8rem; background: #fff; padding: 1rem; color: #818999; font-size: 0.75rem; }
	.error-state { display: flex; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; border-radius: 0.75rem; background: #fff0ef; padding: 0.9rem 1rem; color: #a63c43; font-size: 0.73rem; }
	.error-state button { border: 0; background: transparent; color: inherit; text-decoration: underline; cursor: pointer; }
	.overview-card,.detail-card { min-width: 0; border: 1px solid #e9ecf0; border-radius: 1rem; background: #fff; box-shadow: 0 5px 16px rgb(22 29 44 / 2%); }
	.overview-card { overflow: hidden; }
	.overview-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem 1rem 0.75rem; }
	.overview-title { display: flex; align-items: center; flex-wrap: wrap; gap: 0.6rem; }
	h2 { margin: 0; color: #272d39; font-size: 0.9rem; font-weight: 680; letter-spacing: -0.02em; }
	.overview-title p { margin: 0.2rem 0 0; color: #858c98; font-size: 0.65rem; }
	.overview-title :global(.badge) { height: 1.4rem; border-color: #e3e7eb; color: #77808c; font-size: 0.61rem; }
	.search-box { width: min(230px, 30vw); display: flex; align-items: center; gap: 0.45rem; border: 1px solid #e8ebef; border-radius: 0.6rem; padding: 0.5rem 0.6rem; color: #969ca7; }
	.search-box input { width: 100%; min-width: 0; border: 0; outline: 0; color: #404756; font: inherit; font-size: 0.68rem; }
	.search-box input::placeholder { color: #a4aab4; }
	.legend { display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem 1rem; padding: 0.4rem 1rem 0.8rem; }
	.legend span,.overview-footer > span:not(.footer-note) { display: inline-flex; align-items: center; gap: 0.38rem; color: #707887; font-size: 0.64rem; }
	.legend i,.overview-footer i { width: 0.46rem; height: 0.46rem; border-radius: 50%; }
	.legend i.prefer,.overview-footer i.prefer { background: #6aa680; }
	.legend i.prefer_not { background: #d5a142; }
	.legend i.unavailable,.overview-footer i.unavailable { background: #d77d73; }
	.table-scroll { max-width: 100%; overflow: auto; border-top: 1px solid #edf0f3; }
	table { width: 100%; min-width: 990px; border-collapse: separate; border-spacing: 0; table-layout: fixed; }
	thead th { position: sticky; top: 0; z-index: 1; height: 2.6rem; border-bottom: 1px solid #e9ecf0; background: #fafbfc; color: #707887; font-size: 0.65rem; font-weight: 650; text-align: left; }
	thead th:not(:first-child) { padding-inline: 0.55rem; }
	.employee-column { width: 200px; position: sticky; left: 0; z-index: 2; background: #fafbfc; }
	thead .employee-column { z-index: 3; padding-left: 1rem; }
	tbody tr { height: 5.2rem; }
	tbody tr.chosen td,tbody tr.chosen .employee-column { background: #f6f7fb; }
	tbody td,tbody th { border-bottom: 1px solid #eff1f3; }
	tbody td { vertical-align: middle; padding: 0.45rem; border-left: 1px solid #f0f2f4; }
	.employee-cell { z-index: 1; padding: 0.4rem 0.55rem 0.4rem 0.75rem; text-align: left; }
	.employee-select { width: 100%; display: flex; align-items: center; gap: 0.55rem; border: 0; border-radius: 0.65rem; background: transparent; padding: 0.35rem; text-align: left; cursor: pointer; }
	.employee-select:hover,.employee-select[aria-pressed='true'] { background: #eef0f7; }
	.employee-avatar { width: 1.95rem; height: 1.95rem; flex: 0 0 auto; display: grid; place-items: center; border-radius: 50%; font-size: 0.62rem; font-weight: 700; }
	.employee-avatar.violet { background: #f0e5f7; color: #765493; }
	.employee-avatar.blue { background: #e3eff7; color: #4e7691; }
	.employee-avatar.peach { background: #f8e9df; color: #9e6d50; }
	.employee-avatar.large { width: 2.7rem; height: 2.7rem; font-size: 0.74rem; }
	.employee-name { min-width: 0; display: grid; gap: 0.16rem; }
	.employee-name strong { overflow: hidden; color: #3b414e; font-size: 0.68rem; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
	.employee-name small { color: #969ca7; font-size: 0.59rem; }
	.day-ranges { min-height: 3rem; display: flex; flex-direction: column; justify-content: center; gap: 0.25rem; }
	.range-chip { min-width: 0; display: grid; gap: 0.12rem; border: 1px solid transparent; border-radius: 0.48rem; padding: 0.32rem 0.38rem; }
	.range-chip strong { color: #397754; font-size: 0.61rem; font-weight: 700; white-space: nowrap; }
	.range-chip strong span { padding-inline: 0.12rem; color: #86aa93; font-weight: 400; }
	.range-chip small { overflow: hidden; color: #538164; font-size: 0.53rem; text-overflow: ellipsis; white-space: nowrap; }
	.range-chip.prefer { border-color: #d3eee0; background: #ecf8f2; }
	.range-chip.prefer_not { border-color: #f8e7c2; background: #fff7e8; }
	.range-chip.prefer_not strong,.range-chip.prefer_not small { color: #88631e; }
	.range-chip.unavailable { border-color: #f5d8d5; background: #fff0ef; }
	.range-chip.unavailable strong,.range-chip.unavailable small { color: #99534e; }
	.open-label { color: #a0a6b0; font-size: 0.58rem; }
	.no-results { padding: 1.5rem; color: #858c98; text-align: center; font-size: 0.72rem; }
	.overview-footer { display: flex; align-items: center; flex-wrap: wrap; gap: 0.8rem 1rem; border-top: 1px solid #eff1f3; padding: 0.75rem 1rem; }
	.footer-note { margin-left: auto; color: #9aa0aa; font-size: 0.6rem; }
	.detail-card { margin-top: 1rem; padding: 1rem; }
	.detail-heading { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 0.85rem; }
	.person-heading { display: flex; align-items: center; gap: 0.65rem; }
	.person-title { display: flex; align-items: center; flex-wrap: wrap; gap: 0.45rem; }
	.person-title :global(.badge) { height: 1.3rem; border-color: #e3e7eb; color: #77808c; font-size: 0.57rem; }
	.person-heading p { margin: 0.18rem 0 0; color: #858c98; font-size: 0.64rem; }
	.readonly-button { height: 2rem; border-color: #e5e8ec; color: #8c939e; font-size: 0.62rem; }
	@media (max-width: 720px) { .page-heading { align-items: flex-start; flex-direction: column; gap: 0.8rem; } .overview-toolbar { align-items: flex-start; flex-direction: column; } .search-box { width: 100%; } .preview-notice :global(.badge) { display: none; } .footer-note { width: 100%; margin-left: 0; } }
	@media (max-width: 500px) { .detail-card { padding: 0.75rem; } .detail-heading { align-items: flex-start; flex-direction: column; } .week-label { align-self: flex-start; } }
</style>
