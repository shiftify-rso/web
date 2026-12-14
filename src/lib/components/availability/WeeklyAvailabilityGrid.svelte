<script lang="ts">
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import {
		AVAILABILITY_KINDS,
		fromAvailabilityGrid,
		KIND_LABELS,
		toAvailabilityGrid,
		WEEKDAYS,
		type AvailabilityKind,
		type WeeklyAvailability
	} from '#lib/availability/types.js';

	type Props = {
		value: WeeklyAvailability;
		editable?: boolean;
	};

	let { value = $bindable(), editable = true }: Props = $props();
	let selectedKind: AvailabilityKind = $state('prefer');
	let isPainting = $state(false);
	let paintKind: AvailabilityKind | null = $state('prefer');
	let cells = $derived(toAvailabilityGrid(value));
	const intervals = Array.from({ length: 48 }, (_, index) => index);

	function timeLabel(index: number) {
		return `${String(Math.floor(index / 2)).padStart(2, '0')}:${index % 2 === 0 ? '00' : '30'}`;
	}

	function updateCell(day: (typeof WEEKDAYS)[number]['key'], index: number, kind: AvailabilityKind | null) {
		const next = toAvailabilityGrid(value);
		next[day][index] = kind;
		value = fromAvailabilityGrid(next);
	}

	function beginPaint(event: PointerEvent, day: (typeof WEEKDAYS)[number]['key'], index: number) {
		if (!editable || event.button !== 0) return;
		event.preventDefault();
		isPainting = true;
		paintKind = cells[day][index] === selectedKind ? null : selectedKind;
		updateCell(day, index, paintKind);
	}

	function continuePaint(day: (typeof WEEKDAYS)[number]['key'], index: number) {
		if (editable && isPainting) updateCell(day, index, paintKind);
	}

	function toggleWithKeyboard(event: KeyboardEvent, day: (typeof WEEKDAYS)[number]['key'], index: number) {
		if (!editable || (event.key !== 'Enter' && event.key !== ' ')) return;
		event.preventDefault();
		updateCell(day, index, cells[day][index] === selectedKind ? null : selectedKind);
	}
</script>

<svelte:window onpointerup={() => (isPainting = false)} onpointercancel={() => (isPainting = false)} />

{#if editable}
	<div class="paint-toolbar" aria-label="Choose an availability type">
		<span class="toolbar-label">Mark time as</span>
		{#each AVAILABILITY_KINDS as kind (kind)}
			<Button
				variant={selectedKind === kind ? 'default' : 'outline'}
				size="sm"
				class={`kind-button ${selectedKind === kind ? `selected-${kind}` : ''}`}
				aria-pressed={selectedKind === kind}
				onclick={() => (selectedKind = kind)}
			>
				<span class={`kind-indicator ${kind}`}></span>{KIND_LABELS[kind]}
			</Button>
		{/each}
		<span class="paint-hint">Click or drag across half-hour blocks</span>
	</div>
{/if}

<div class="calendar-frame" class:readonly={!editable}>
	<div class="calendar-scroll" role="region" aria-label="Weekly availability calendar. Scroll to move through the day and week.">
		<div class="calendar-grid" class:painting={isPainting}>
			<div class="calendar-corner"><span>LOCAL TIME</span></div>
			{#each WEEKDAYS as day (day.key)}
				<div class="day-header"><strong>{day.label}</strong><span>{day.short}</span></div>
			{/each}

			{#each intervals as index (index)}
				<div class="time-label" class:hour-start={index % 2 === 0} class:half-hour={index % 2 !== 0}>{index % 2 === 0 ? timeLabel(index) : '·'}</div>
				{#each WEEKDAYS as day (day.key)}
					{@const kind = cells[day.key][index]}
					<button
						type="button"
						class={`time-cell ${kind ?? 'empty'} ${index % 2 === 0 ? 'hour-start' : 'half-hour'}`}
						class:editable
						aria-label={`${day.label}, ${timeLabel(index)} to ${timeLabel(index + 1)}, ${kind ? KIND_LABELS[kind] : 'not marked'}`}
						aria-pressed={kind !== null}
						tabindex={editable ? 0 : -1}
						disabled={!editable}
						onpointerdown={(event) => beginPaint(event, day.key, index)}
						onpointerenter={() => continuePaint(day.key, index)}
						onkeydown={(event) => toggleWithKeyboard(event, day.key, index)}
					>
						{#if kind && index % 2 === 0}<span class="cell-label">{KIND_LABELS[kind]}</span>{/if}
					</button>
				{/each}
			{/each}
		</div>
	</div>
	<div class="calendar-footer"><Badge variant="outline">30 min</Badge><span>Choose individual half-hours. Adjacent blocks of the same type save as one time range.</span></div>
</div>

<style>
	.paint-toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 0.45rem; margin: 0.65rem 0 0.9rem; }
	.toolbar-label { margin-right: 0.2rem; color: #777f8d; font-size: 0.68rem; font-weight: 600; }
	.kind-button { height: 2rem; gap: 0.4rem; border-color: #e2e6eb; border-radius: 0.65rem; padding-inline: 0.65rem; color: #626b79; font-size: 0.65rem; }
	.kind-button.selected-prefer { border-color: #3e815d; background: #3e815d; color: #fff; }
	.kind-button.selected-prefer_not { border-color: #ae7f28; background: #ae7f28; color: #fff; }
	.kind-button.selected-unavailable { border-color: #bb665d; background: #bb665d; color: #fff; }
	.kind-indicator { width: 0.48rem; height: 0.48rem; border-radius: 50%; background: #6aa680; }
	.kind-indicator.prefer_not { background: #d5a142; }
	.kind-indicator.unavailable { background: #d77d73; }
	.paint-hint { margin-left: auto; color: #9aa0aa; font-size: 0.62rem; }
	.calendar-frame { overflow: hidden; border: 1px solid #e6e9ed; border-radius: 0.9rem; background: #fff; }
	.calendar-scroll { max-height: min(68vh, 790px); overflow: auto; overscroll-behavior: contain; }
	.calendar-grid { min-width: 820px; display: grid; grid-template-columns: 58px repeat(7, minmax(92px, 1fr)); grid-template-rows: 42px repeat(48, 27px); }
	.calendar-corner,.day-header { position: sticky; top: 0; z-index: 3; display: flex; align-items: center; border-bottom: 1px solid #e7eaee; background: #fafbfc; }
	.calendar-corner { left: 0; z-index: 5; justify-content: center; color: #a0a6b0; font-size: 0.48rem; font-weight: 700; letter-spacing: 0.06em; }
	.day-header { justify-content: center; gap: 0.35rem; border-left: 1px solid #edf0f3; color: #4a5260; font-size: 0.67rem; }
	.day-header span { display: none; color: #8d94a0; font-size: 0.61rem; }
	.time-label { position: sticky; left: 0; z-index: 2; display: flex; align-items: flex-start; justify-content: center; border-right: 1px solid #e9ecf0; background: #fafbfc; color: #9ba1ab; font-size: 0.58rem; line-height: 1; padding-top: 0.18rem; }
	.time-label.hour-start { border-top: 1px solid #e5e8ec; color: #717987; }
	.time-label.half-hour { border-top: 1px dotted #edf0f3; }
	.time-cell { position: relative; min-width: 0; border: 0; border-left: 1px solid #f0f2f4; border-radius: 0; background: #fff; padding: 0; touch-action: none; }
	.time-cell.hour-start { border-top: 1px solid #e5e8ec; }
	.time-cell.half-hour { border-top: 1px dotted #edf0f3; }
	.time-cell.empty:hover { background: #f7f8fa; }
	.time-cell.prefer { background: #e8f5ed; }
	.time-cell.prefer_not { background: #fff3d9; }
	.time-cell.unavailable { background: #fdebe8; }
	.time-cell.prefer:hover { background: #d8eddf; }
	.time-cell.prefer_not:hover { background: #f8e9c4; }
	.time-cell.unavailable:hover { background: #f5d9d4; }
	.time-cell:focus-visible { z-index: 1; outline: 2px solid #536a9d; outline-offset: -2px; }
	.cell-label { position: absolute; top: 50%; left: 0.35rem; z-index: 1; overflow: hidden; color: #397754; font-size: 0.56rem; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; transform: translateY(-50%); pointer-events: none; }
	.time-cell.prefer_not .cell-label { color: #88631e; }
	.time-cell.unavailable .cell-label { color: #99534e; }
	.readonly .time-cell { cursor: default; }
	.calendar-footer { display: flex; align-items: center; gap: 0.55rem; border-top: 1px solid #e9ecf0; background: #fbfcfd; padding: 0.65rem 0.8rem; color: #858c98; font-size: 0.62rem; }
	.calendar-footer :global(.badge) { border-color: #e5e8ec; background: #fff; color: #737b89; font-size: 0.58rem; }
	@media (max-width: 760px) { .calendar-grid { min-width: 760px; grid-template-columns: 50px repeat(7, minmax(92px, 1fr)); } .day-header strong { display: none; } .day-header span { display: inline; } .paint-hint { width: 100%; margin-left: 0; } }
	@media (max-width: 500px) { .kind-button { padding-inline: 0.5rem; } .toolbar-label { width: 100%; } .calendar-scroll { max-height: 65vh; } }
</style>
