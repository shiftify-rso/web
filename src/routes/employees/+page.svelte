<script lang="ts">
	import { onMount, getContext } from 'svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { apiFetch, ApiError } from '#lib/api/client.js';
	import { SESSION_KEY, type AuthState } from '#lib/auth/session.svelte.js';

	type Employee = {
		id: string;
		name: string;
		email: string;
		role: 'admin' | 'manager' | 'employee';
		seniority: 'intern' | 'junior' | 'mid' | 'senior';
		contract_hours_per_week: number;
		department_ids: string[];
		skill_ids: string[];
	};
	type EmployeePage = { items: Employee[]; next_cursor: string | null; has_more: boolean };

	const session = getContext<AuthState>(SESSION_KEY);
	let employees: Employee[] = $state([]);
	let cursor = $state<string | null>(null);
	let hasMore = $state(false);
	let loading = $state(true);
	let loadingMore = $state(false);
	let showForm = $state(false);
	let saving = $state(false);
	let searchTerm = $state('');
	let error = $state('');
	let notice = $state('');
	let name = $state('');
	let email = $state('');
	let role = $state<Employee['role']>('employee');
	let seniority = $state<Employee['seniority']>('junior');
	let contractHours = $state(40);
	let visibleEmployees = $derived(employees.filter((employee) =>
		`${employee.name} ${employee.email}`.toLowerCase().includes(searchTerm.toLowerCase())
	));

	onMount(() => {
		if (session.role === 'admin') void loadEmployees();
		else loading = false;
	});

	async function loadEmployees(append = false) {
		if (!session.client) return;
		if (append) loadingMore = true;
		else loading = true;
		error = '';
		try {
			const params = new URLSearchParams({ limit: '50' });
			if (append && cursor) params.set('cursor', cursor);
			const response = await apiFetch(session.client, `/api/staff/v1/employees?${params}`);
			const page = (await response.json()) as EmployeePage;
			employees = append ? [...employees, ...page.items] : page.items;
			cursor = page.next_cursor;
			hasMore = page.has_more;
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Could not load employees.';
		} finally {
			loading = false;
			loadingMore = false;
		}
	}

	async function createEmployee(event: SubmitEvent) {
		event.preventDefault();
		if (!session.client) return;
		saving = true;
		error = '';
		notice = '';
		try {
			const response = await apiFetch(session.client, '/api/staff/v1/employees', {
				method: 'POST',
				headers: { 'Idempotency-Key': crypto.randomUUID() },
				body: JSON.stringify({
					name,
					email,
					role,
					seniority,
					contract_hours_per_week: contractHours,
					department_ids: [],
					skill_ids: []
				})
			});
			const created = (await response.json()) as Employee;
			employees = [created, ...employees];
			showForm = false;
			notice = `${created.name} was added. Keycloak will send the account invitation after employee provisioning completes.`;
			name = '';
			email = '';
			role = 'employee';
			seniority = 'junior';
			contractHours = 40;
		} catch (cause) {
			error = cause instanceof ApiError && cause.code === 'EMAIL_TAKEN'
				? 'An employee with this email already exists in your organization.'
				: cause instanceof Error ? cause.message : 'Could not add this employee.';
		} finally {
			saving = false;
		}
	}
</script>

<svelte:head>
	<title>Shiftify · Employees</title>
	<meta name="description" content="Manage employee accounts for your organization." />
</svelte:head>

{#if session.role !== 'admin'}
	<section class="access-card"><h1>Administrator access required</h1><p>Only organization administrators can manage employee accounts.</p></section>
{:else}
	<section class="page-heading">
		<div><div class="eyebrow"><span class="eyebrow-line"></span> PEOPLE</div><h1>Employees</h1><p class="page-subtitle">Manage access and invite people to Shiftify.</p></div>
		<Button class="add-button" onclick={() => (showForm = !showForm)}>{showForm ? 'Cancel' : 'Add employee'}</Button>
	</section>

	<div class="connected-note"><span class="status-dot"></span><div><strong>Connected to staff</strong><span>Employees belong to your organization. New accounts are invited through Keycloak.</span></div><Badge variant="outline">{employees.length} people</Badge></div>

	{#if notice}<p class="notice" role="status">{notice}</p>{/if}
	{#if error}<p class="error" role="alert">{error}<button onclick={() => void loadEmployees()}>Retry</button></p>{/if}

	{#if showForm}
		<form class="form-card" onsubmit={createEmployee}>
			<div class="form-heading"><div><h2>Add a person</h2><p>They will receive an email to set their password after provisioning.</p></div></div>
			<div class="form-grid">
				<label>Full name<input bind:value={name} maxlength="200" autocomplete="name" required /></label>
				<label>Email address<input bind:value={email} type="email" maxlength="254" autocomplete="email" required /></label>
				<label>Role<select bind:value={role}><option value="employee">Employee</option><option value="manager">Manager</option><option value="admin">Admin</option></select></label>
				<label>Seniority<select bind:value={seniority}><option value="intern">Intern</option><option value="junior">Junior</option><option value="mid">Mid</option><option value="senior">Senior</option></select></label>
				<label>Contract hours per week<input bind:value={contractHours} type="number" min="0.01" max="80" step="0.25" required /></label>
			</div>
			<p class="form-footnote">Department and skill assignment will be available when those staff directories are implemented.</p>
			<div class="form-actions"><Button type="button" variant="outline" onclick={() => (showForm = false)}>Cancel</Button><Button class="add-button" type="submit" disabled={saving}>{saving ? 'Adding…' : 'Add employee'}</Button></div>
		</form>
	{/if}

	<section class="directory-card">
		<div class="directory-toolbar"><div><h2>Organization directory</h2><p>Account invitations are sent after the employee event is processed.</p></div><label class="search"><span aria-hidden="true">⌕</span><input bind:value={searchTerm} placeholder="Search name or email" aria-label="Search employees" /></label></div>
		{#if loading}
			<p class="empty-state">Loading employees…</p>
		{:else if visibleEmployees.length === 0}
			<p class="empty-state">{employees.length ? 'No employees match your search.' : 'No employees yet. Add the first person to your organization.'}</p>
		{:else}
			<div class="table-scroll"><table><thead><tr><th>Employee</th><th>Role</th><th>Seniority</th><th>Contract</th></tr></thead><tbody>
				{#each visibleEmployees as employee (employee.id)}
					<tr><td><div class="person"><span class="avatar">{employee.name.slice(0, 1).toUpperCase()}</span><div><strong>{employee.name}</strong><small>{employee.email}</small></div></div></td><td><Badge variant="outline">{employee.role}</Badge></td><td>{employee.seniority}</td><td>{employee.contract_hours_per_week} h / week</td></tr>
				{/each}
			</tbody></table></div>
		{/if}
		{#if hasMore}<div class="load-more"><Button variant="outline" disabled={loadingMore} onclick={() => void loadEmployees(true)}>{loadingMore ? 'Loading…' : 'Load more'}</Button></div>{/if}
	</section>
{/if}

<style>
	.page-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 1.5rem; margin: 0.15rem 0 1.55rem; }
	.eyebrow { display: flex; align-items: center; gap: 0.45rem; color: #818999; font-size: 0.61rem; font-weight: 750; letter-spacing: 0.13em; }
	.eyebrow-line { width: 1rem; height: 2px; border-radius: 5px; background: #d58d5d; }
	h1 { margin: 0.55rem 0 0.35rem; color: #202532; font-size: clamp(1.7rem, 3vw, 2.25rem); font-weight: 700; letter-spacing: -0.055em; line-height: 1.1; }
	h2 { margin: 0; color: #272d39; font-size: 0.9rem; font-weight: 680; }
	.page-subtitle { margin: 0; color: #798190; font-size: 0.88rem; }
	:global(.add-button) { min-height: 2.45rem; border-radius: 0.7rem; background: #303e69; color: white; padding-inline: 1rem; font-size: 0.75rem; font-weight: 650; }
	.connected-note,.form-card,.directory-card,.access-card { border: 1px solid #e8ebef; border-radius: 1rem; background: white; box-shadow: 0 5px 16px rgb(22 29 44 / 2%); }
	.connected-note { display: flex; align-items: center; gap: 0.7rem; margin-bottom: 1rem; padding: 0.85rem 1rem; }
	.status-dot { width: 0.55rem; height: 0.55rem; border-radius: 50%; background: #64a477; box-shadow: 0 0 0 4px #eff7f0; }
	.connected-note div { display: grid; gap: 0.16rem; }
	.connected-note strong { color: #3c4656; font-size: 0.73rem; }
	.connected-note span { color: #818999; font-size: 0.66rem; }
	.connected-note :global(.badge) { margin-left: auto; color: #586477; font-size: 0.65rem; }
	.notice,.error { margin: 0 0 1rem; border-radius: 0.7rem; padding: 0.8rem 1rem; font-size: 0.74rem; }
	.notice { background: #eef7f0; color: #477754; }
	.error { display: flex; justify-content: space-between; gap: 0.75rem; background: #fff0ef; color: #a63c43; }
	.error button { border: 0; background: transparent; color: inherit; text-decoration: underline; cursor: pointer; }
	.form-card { margin-bottom: 1rem; padding: 1.1rem; }
	.form-heading { margin-bottom: 0.9rem; }
	.form-heading p,.directory-toolbar p { margin: 0.25rem 0 0; color: #818999; font-size: 0.68rem; }
	.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
	.form-grid label { display: grid; gap: 0.35rem; color: #555e6d; font-size: 0.68rem; font-weight: 600; }
	.form-grid input,.form-grid select { min-width: 0; height: 2.45rem; border: 1px solid #e0e4e9; border-radius: 0.55rem; background: #fff; padding: 0 0.7rem; color: #303746; font: inherit; font-size: 0.74rem; }
	.form-grid input:focus,.form-grid select:focus { outline: 2px solid #dfe5f6; border-color: #8392bd; }
	.form-footnote { margin: 0.8rem 0 0; color: #8a909b; font-size: 0.65rem; }
	.form-actions { display: flex; justify-content: flex-end; gap: 0.55rem; margin-top: 1rem; }
	.directory-card { overflow: hidden; }
	.directory-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem; }
	.search { width: min(250px, 42vw); display: flex; align-items: center; gap: 0.45rem; border: 1px solid #e6e9ed; border-radius: 0.6rem; padding: 0.45rem 0.6rem; color: #969ca7; }
	.search input { width: 100%; min-width: 0; border: 0; outline: 0; color: #404756; font: inherit; font-size: 0.68rem; }
	.table-scroll { overflow-x: auto; }
	table { width: 100%; border-collapse: collapse; text-align: left; }
	thead { background: #fafbfc; }
	th { color: #89909d; font-size: 0.62rem; font-weight: 650; }
	th,td { border-top: 1px solid #eef0f3; padding: 0.72rem 1rem; white-space: nowrap; }
	td { color: #5d6573; font-size: 0.7rem; }
	.person { display: flex; align-items: center; gap: 0.65rem; }
	.avatar { width: 2rem; height: 2rem; display: grid; place-items: center; border-radius: 50%; background: #edf0f8; color: #46577f; font-size: 0.72rem; font-weight: 700; }
	.person div { display: grid; gap: 0.15rem; }
	.person strong { color: #323947; font-size: 0.72rem; font-weight: 650; }
	.person small { color: #89909d; font-size: 0.64rem; }
	td :global(.badge) { text-transform: capitalize; }
	.empty-state { margin: 0; padding: 2rem 1rem; color: #818999; text-align: center; font-size: 0.74rem; }
	.load-more { display: flex; justify-content: center; border-top: 1px solid #eef0f3; padding: 0.8rem; }
	.access-card { padding: 1.5rem; }
	.access-card p { color: #798190; font-size: 0.8rem; }
	@media (max-width: 680px) { .page-heading,.directory-toolbar { align-items: stretch; flex-direction: column; } .form-grid { grid-template-columns: 1fr; } .search { width: 100%; } .connected-note { align-items: flex-start; } .connected-note :global(.badge) { align-self: flex-start; } }
</style>
