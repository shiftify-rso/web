<script lang="ts">
	import { ArrowRight, Check, Clock3, Info, Sparkles } from '@lucide/svelte';
	import { getContext, onMount } from 'svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import WeeklyAvailabilityGrid from '#lib/components/availability/WeeklyAvailabilityGrid.svelte';
	import { apiFetch, ApiError } from '#lib/api/client.js';
	import { SESSION_KEY, type AuthState } from '#lib/auth/session.svelte.js';
	import { weekFromApi, weekToApi, type AvailabilityResponse } from '#lib/availability/api.js';
	import { emptyWeek } from '#lib/availability/types.js';
	import type { AvailabilityKind, WeeklyAvailability } from '#lib/availability/types.js';

	const session = getContext<AuthState>(SESSION_KEY);
	let week: WeeklyAvailability = $state(emptyWeek());
	let savedWeek: WeeklyAvailability = $state(emptyWeek());
	let etag = $state<string | null>(null);
	let loading = $state(true);
	let saving = $state(false);
	let error = $state('');
	let notice = $state('');
	let isDirty = $derived(JSON.stringify(week) !== JSON.stringify(savedWeek));
	let preferredCount = $derived(Object.values(week).flat().filter((slot) => slot.kind === 'prefer').length);
	let unavailableCount = $derived(Object.values(week).flat().filter((slot) => slot.kind === 'unavailable').length);
	let openDays = $derived(Object.values(week).filter((slots) => slots.length === 0).length);

	const legend: { kind: AvailabilityKind; label: string }[] = [
		{ kind: 'prefer', label: 'Prefer to work' },
		{ kind: 'prefer_not', label: 'Rather not' },
		{ kind: 'unavailable', label: 'Unavailable' }
	];

	onMount(() => void loadAvailability());

	async function loadAvailability() {
		loading = true;
		error = '';
		try {
			if (!session.client) throw new Error('Sign in before editing availability.');
			const response = await apiFetch(session.client, '/api/availability/v1/availability/me');
			const data = (await response.json()) as AvailabilityResponse;
			etag = response.headers.get('ETag');
			week = weekFromApi(data.slots);
			savedWeek = structuredClone(week);
		} catch (cause) {
			error = cause instanceof ApiError && cause.status === 403
				? 'This account has no employee profile. Create an employee account to set personal availability.'
				: cause instanceof Error ? cause.message : 'Could not load availability.';
		} finally {
			loading = false;
		}
	}

	async function saveAvailability() {
		if (!session.client) return;
		saving = true;
		error = '';
		notice = '';
		try {
			const response = await apiFetch(session.client, '/api/availability/v1/availability/me', {
				method: 'PUT',
				headers: etag ? { 'If-Match': etag } : {},
				body: JSON.stringify(weekToApi(week))
			});
			const data = (await response.json()) as AvailabilityResponse;
			etag = response.headers.get('ETag');
			week = weekFromApi(data.slots);
			savedWeek = structuredClone(week);
			notice = 'Your weekly availability is saved.';
		} catch (cause) {
			error = cause instanceof ApiError && cause.status === 412
				? 'Your availability changed elsewhere. Reload the latest version before saving again.'
				: cause instanceof Error ? cause.message : 'Could not save availability.';
		} finally {
			saving = false;
		}
	}

	function discardChanges() {
		week = structuredClone(savedWeek);
		notice = 'Unsaved changes were discarded.';
	}
</script>

<section class="page-heading">
	<div>
		<div class="eyebrow"><span class="eyebrow-line"></span> YOUR WORK PATTERN</div>
		<h1>My availability</h1>
		<p class="page-subtitle">Let your manager know when you’d like to work each week.</p>
	</div>
	<div class="heading-actions">
		<Button variant="outline" class="quiet-button" disabled={!isDirty || saving || Boolean(error)} onclick={discardChanges}>Discard changes</Button>
		<Button class="save-button" disabled={!isDirty || saving || loading || Boolean(error)} onclick={saveAvailability}>{#if saving}Saving…{:else if isDirty}<Check size={16} /> Save changes{:else}<Check size={16} /> Saved{/if}</Button>
	</div>
</section>

<div class="preview-notice" role="status">
	<span class="preview-icon"><Info size={16} /></span>
	<div><strong>Connected to availability</strong><span>Your recurring week is stored by the availability service.</span></div>
	<Badge variant="outline">Live data</Badge>
</div>

{#if loading}<p class="inline-notice" role="status">Loading your saved availability…</p>{/if}
{#if error}<p class="inline-error" role="alert">{error}<button onclick={() => void loadAvailability()}>Retry</button></p>{/if}

<section class="summary-grid" aria-label="Weekly availability summary">
	<div class="summary-card summary-primary">
		<div class="summary-icon purple"><Sparkles size={17} /></div>
		<div class="summary-text"><span>Preferred work windows</span><strong>{preferredCount}<small> time blocks</small></strong></div>
		<div class="summary-aside">Recurring</div>
	</div>
	<div class="summary-card">
		<div class="summary-icon coral"><Clock3 size={17} /></div>
		<div class="summary-text"><span>Unavailable blocks</span><strong>{unavailableCount}<small> marked</small></strong></div>
	</div>
	<div class="summary-card">
		<div class="summary-icon green"><Check size={17} /></div>
		<div class="summary-text"><span>Open days</span><strong>{openDays}<small> no preference</small></strong></div>
	</div>
</section>

<section class="schedule-section">
	<div class="section-heading">
		<div>
			<div class="title-line"><h2>Your weekly pattern</h2><Badge class="recurring-badge" variant="outline">Repeats weekly</Badge></div>
			<p>Set the times you prefer, would rather avoid, or cannot work.</p>
		</div>
		<a class="help-link" href="#availability-guide">How it works <ArrowRight size={14} /></a>
	</div>

	<div class="legend" aria-label="Availability types">
		{#each legend as item (item.kind)}
			<span><i class={`legend-dot ${item.kind}`}></i>{item.label}</span>
		{/each}
	</div>

	<WeeklyAvailabilityGrid bind:value={week} editable={!loading && !error} />

	<div class="save-row">
		<div class="save-copy"><span class="save-indicator" class:changed={isDirty}></span><span>{isDirty ? 'You have unsaved changes' : 'All changes saved'}</span></div>
		<Button class="save-button" disabled={!isDirty || saving || loading || Boolean(error)} onclick={saveAvailability}>{#if saving}Saving…{:else if isDirty}<Check size={16} /> Save changes{:else}<Check size={16} /> Saved{/if}</Button>
	</div>
	{#if notice}<p class="inline-notice" role="status"><Check size={14} />{notice}</p>{/if}
</section>

<section class="guide-card" id="availability-guide">
	<div class="guide-symbol"><Sparkles size={18} /></div>
	<div class="guide-copy"><strong>A little flexibility goes a long way</strong><p>Leave days open when you can work any time. Your manager can use these preferences to build a schedule that works for everyone.</p></div>
	<a href="/team-availability" aria-label="Preview team availability"><ArrowRight size={18} /></a>
</section>

<style>
	.page-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 1.5rem; margin: 0.15rem 0 1.55rem; }
	.eyebrow { display: flex; align-items: center; gap: 0.45rem; color: #818999; font-size: 0.61rem; font-weight: 750; letter-spacing: 0.13em; }
	.eyebrow-line { width: 1rem; height: 2px; border-radius: 5px; background: #d58d5d; }
	h1 { margin: 0.55rem 0 0.35rem; color: #202532; font-size: clamp(1.7rem, 3vw, 2.25rem); font-weight: 700; letter-spacing: -0.055em; line-height: 1.1; }
	.page-subtitle { margin: 0; color: #798190; font-size: 0.88rem; }
	.heading-actions { display: flex; align-items: center; gap: 0.6rem; }
	.quiet-button,.save-button { height: 2.45rem; border-radius: 0.7rem; padding-inline: 0.85rem; font-size: 0.75rem; font-weight: 650; }
	.quiet-button { border-color: #e2e5e9; background: #fff; color: #565e6d; }
	.save-button { background: #303e69; color: #fff; box-shadow: 0 4px 10px rgb(48 62 105 / 16%); }
	.save-button:hover { background: #25335d; }
	.save-button:disabled { background: #e9ebef; color: #969ca7; box-shadow: none; }
	.preview-notice { display: flex; align-items: center; gap: 0.7rem; margin-bottom: 1.15rem; border: 1px solid #e3e7f0; border-radius: 0.85rem; background: #f1f3f9; padding: 0.7rem 0.85rem; }
	.preview-icon { width: 1.8rem; height: 1.8rem; flex: 0 0 auto; display: grid; place-items: center; border-radius: 0.55rem; background: #e5e9f4; color: #43557f; }
	.preview-notice div { display: grid; gap: 0.1rem; }
	.preview-notice strong { color: #3d4968; font-size: 0.72rem; font-weight: 700; }
	.preview-notice span { color: #747d90; font-size: 0.68rem; }
	.preview-notice :global(.badge) { margin-left: auto; border-color: #dce1ec; background: #fff; color: #68738c; font-size: 0.62rem; }
	.summary-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.8rem; margin-bottom: 1.4rem; }
	.summary-card { min-width: 0; display: flex; align-items: center; gap: 0.75rem; border: 1px solid #e9ecf0; border-radius: 0.9rem; background: #fff; padding: 0.88rem 1rem; }
	.summary-primary { border-color: #e4e6f0; }
	.summary-icon { width: 2.2rem; height: 2.2rem; flex: 0 0 auto; display: grid; place-items: center; border-radius: 0.7rem; }
	.summary-icon.purple { background: #f0eef9; color: #72639f; }
	.summary-icon.coral { background: #fff0ec; color: #c87862; }
	.summary-icon.green { background: #edf7f0; color: #5b966e; }
	.summary-text { min-width: 0; display: grid; gap: 0.15rem; }
	.summary-text span { color: #818896; font-size: 0.66rem; }
	.summary-text strong { color: #292f3c; font-size: 1.08rem; font-weight: 700; letter-spacing: -0.04em; }
	.summary-text small { color: #8c929d; font-size: 0.64rem; font-weight: 500; letter-spacing: 0; }
	.summary-aside { margin-left: auto; color: #9ba1ab; font-size: 0.59rem; }
	.schedule-section { border: 1px solid #e9ecf0; border-radius: 1.05rem; background: #fff; padding: 1.25rem; box-shadow: 0 5px 16px rgb(22 29 44 / 2%); }
	.section-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; margin-bottom: 1.05rem; }
	.title-line { display: flex; align-items: center; flex-wrap: wrap; gap: 0.6rem; }
	h2 { margin: 0; color: #252b37; font-size: 1rem; font-weight: 680; letter-spacing: -0.03em; }
	.section-heading p { margin: 0.28rem 0 0; color: #858c98; font-size: 0.72rem; }
	.recurring-badge { height: 1.35rem; border-color: #e4e9e5; background: #f5f8f5; color: #617765; font-size: 0.59rem; }
	.help-link { display: flex; align-items: center; gap: 0.3rem; padding-top: 0.12rem; color: #707a8b; text-decoration: none; font-size: 0.68rem; white-space: nowrap; }
	.help-link:hover { color: #303e69; }
	.legend { display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem 1rem; margin: 0 0 0.9rem; }
	.legend span { display: inline-flex; align-items: center; gap: 0.38rem; color: #707887; font-size: 0.66rem; }
	.legend-dot { width: 0.46rem; height: 0.46rem; border-radius: 50%; }
	.legend-dot.prefer { background: #6aa680; }
	.legend-dot.prefer_not { background: #d5a142; }
	.legend-dot.unavailable { background: #d77d73; }
	.save-row { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-top: 1rem; border-top: 1px solid #eef0f3; padding-top: 0.9rem; }
	.save-copy { display: flex; align-items: center; gap: 0.48rem; color: #818896; font-size: 0.67rem; }
	.save-indicator { width: 0.43rem; height: 0.43rem; border-radius: 50%; background: #74a985; }
	.save-indicator.changed { background: #d7a143; }
	.inline-notice { display: flex; align-items: center; gap: 0.4rem; margin: 0.7rem 0 0; color: #558368; font-size: 0.68rem; }
	.inline-error { display: flex; align-items: center; gap: 0.65rem; margin: 0.7rem 0; color: #a63c43; font-size: 0.75rem; }
	.inline-error button { border: 0; background: transparent; color: #303e69; text-decoration: underline; cursor: pointer; }
	.guide-card { display: flex; align-items: center; gap: 0.8rem; margin-top: 1rem; border: 1px solid #ede7db; border-radius: 0.9rem; background: #fcfaf6; padding: 0.9rem 1rem; }
	.guide-symbol { width: 2rem; height: 2rem; flex: 0 0 auto; display: grid; place-items: center; border-radius: 0.65rem; background: #f3ead9; color: #a87b3a; }
	.guide-copy { min-width: 0; }
	.guide-copy strong { color: #5c5140; font-size: 0.73rem; font-weight: 680; }
	.guide-copy p { margin: 0.18rem 0 0; color: #8b8172; font-size: 0.67rem; line-height: 1.5; }
	.guide-card > a { display: grid; place-items: center; margin-left: auto; color: #96794c; }
	@media (max-width: 780px) { .page-heading { align-items: flex-start; flex-direction: column; gap: 1rem; } .summary-grid { gap: 0.55rem; } .summary-card { align-items: flex-start; flex-direction: column; gap: 0.5rem; padding: 0.75rem; } .summary-aside { display: none; } }
	@media (max-width: 520px) { .heading-actions { width: 100%; } .heading-actions :global(button) { flex: 1; } .summary-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } .summary-icon { width: 1.85rem; height: 1.85rem; } .summary-text span { min-height: 1.7em; line-height: 1.25; } .summary-text strong { font-size: 0.98rem; } .schedule-section { padding: 0.85rem; } .section-heading { flex-direction: column; } .help-link { align-self: flex-end; } .preview-notice { align-items: flex-start; } .preview-notice :global(.badge) { display: none; } .guide-card { align-items: flex-start; } }
</style>
