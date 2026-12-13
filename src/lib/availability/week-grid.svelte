<script lang="ts">
	import type { AvailabilityKind } from '#lib/graphql/generated/graphql.js';
	import { cn } from '#lib/utils.js';
	import {
		KIND_CLASSES,
		CELL_MINUTES,
		CELLS_PER_DAY,
		DAY_LABELS,
		DAYS,
		KIND_LABELS,
		formatMinutes,
		type WeekCells
	} from './week.js';

	let {
		cells = $bindable(),
		brush = null,
		readonly = false
	}: {
		cells: WeekCells;
		/** What painting sets; null erases. */
		brush?: AvailabilityKind | null;
		readonly?: boolean;
	} = $props();

	/** While the pointer is down: the value every cell it passes gets. */
	let painting = $state<{ value: AvailabilityKind | null } | null>(null);

	const rows = Array.from({ length: CELLS_PER_DAY }, (_, cell) => cell);

	function set(day: number, cell: number, value: AvailabilityKind | null) {
		if (cells[day][cell] !== value) cells[day][cell] = value;
	}

	function start(event: PointerEvent, day: number, cell: number) {
		if (readonly || event.button !== 0) return;
		event.preventDefault();
		// Touch captures the pointer on the first cell; release it so the cells it moves over get events.
		(event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
		const value = cells[day][cell] === brush ? null : brush;
		painting = { value };
		set(day, cell, value);
	}

	function enter(day: number, cell: number) {
		if (painting) set(day, cell, painting.value);
	}

	function keyboard(event: MouseEvent, day: number, cell: number) {
		// Pointer clicks are handled on pointerdown; detail 0 is Enter or Space.
		if (readonly || event.detail !== 0) return;
		set(day, cell, cells[day][cell] === brush ? null : brush);
	}

	function label(day: number, cell: number) {
		const kind = cells[day][cell];
		const from = formatMinutes(cell * CELL_MINUTES);
		const to = formatMinutes((cell + 1) * CELL_MINUTES);
		return `${DAY_LABELS[DAYS[day]]} ${from}–${to}: ${kind ? KIND_LABELS[kind] : 'not set'}`;
	}
</script>

<svelte:window onpointerup={() => (painting = null)} onpointercancel={() => (painting = null)} />

<div class="overflow-x-auto rounded-xl border bg-background">
	<div
		class={cn(
			'grid min-w-[40rem] grid-cols-[3.25rem_repeat(7,minmax(0,1fr))] select-none',
			!readonly && 'touch-none'
		)}
		role="group"
		aria-label="Weekly availability, in half-hour cells"
	>
		<div class="sticky top-0 border-b bg-background"></div>
		{#each DAYS as day (day)}
			<div class="border-b border-l px-1 py-2 text-center text-xs font-medium">
				<span class="hidden sm:inline">{DAY_LABELS[day]}</span>
				<span class="sm:hidden">{DAY_LABELS[day].slice(0, 3)}</span>
			</div>
		{/each}

		{#each rows as cell (cell)}
			{@const fullHour = cell % 2 === 0}
			<div
				class={cn(
					'relative pr-2 text-right text-[10px] leading-none text-muted-foreground tabular-nums',
					fullHour && 'border-t border-border/60'
				)}
			>
				{#if cell % 4 === 0}
					<span class="absolute -top-1.5 right-2 bg-background px-0.5">
						{formatMinutes(cell * CELL_MINUTES)}
					</span>
				{/if}
			</div>
			{#each DAYS as day, dayIndex (day)}
				{@const kind = cells[dayIndex][cell]}
				<button
					type="button"
					class={cn(
						'h-3 border-l outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring',
						'border-t',
						kind
							? [KIND_CLASSES[kind], fullHour ? 'border-t-black/10' : 'border-t-transparent']
							: ['bg-background', fullHour ? 'border-t-border/60' : 'border-t-border/20'],
						!readonly && (kind ? 'hover:brightness-110' : 'hover:bg-muted'),
						readonly && 'cursor-default'
					)}
					aria-label={label(dayIndex, cell)}
					aria-pressed={kind !== null}
					tabindex={readonly ? -1 : 0}
					onpointerdown={(event) => start(event, dayIndex, cell)}
					onpointerenter={() => enter(dayIndex, cell)}
					onclick={(event) => keyboard(event, dayIndex, cell)}
				></button>
			{/each}
		{/each}
	</div>
</div>
