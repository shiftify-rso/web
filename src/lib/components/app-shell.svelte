<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { RouteId } from '$app/types';
	import CalendarClockIcon from '@lucide/svelte/icons/calendar-clock';
	import LogOutIcon from '@lucide/svelte/icons/log-out';
	import FlaskConicalIcon from '@lucide/svelte/icons/flask-conical';
	import { auth } from '#lib/auth/auth.svelte.js';
	import { hasAnyRole, type Role } from '#lib/auth/claims.js';
	import { initials } from '#lib/employees/employee.js';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { cn } from '#lib/utils.js';

	let { mock, children }: { mock: boolean; children: Snippet } = $props();

	type StaticRoute = Exclude<RouteId, `${string}[${string}`>;
	type NavItem =
		| { label: string; href: StaticRoute; roles?: Role[]; soon?: never }
		/** Not built yet (build plan Phase 2+); shown so the structure is visible. */
		| { label: string; href?: never; roles?: Role[]; soon: true };
	const NAV: NavItem[] = [
		{ href: '/', label: 'Home' },
		{ href: '/employees', label: 'Employees', roles: ['admin', 'manager'] },
		{ href: '/schedule', label: 'Schedule' },
		{ href: '/availability', label: 'Availability' },
		{ label: 'Swaps', soon: true }
	];
	const items = $derived(NAV.filter((i) => !i.roles || hasAnyRole(auth.claims.roles, i.roles)));
	const links = $derived(
		items.filter((i): i is NavItem & { href: StaticRoute } => i.href !== undefined)
	);
	const isActive = (href: StaticRoute) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
</script>

<div class="flex min-h-svh flex-col bg-muted/30">
	<header class="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
		<div class="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
			<a href={resolve('/')} class="flex items-center gap-2 font-semibold tracking-tight">
				<span class="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground">
					<CalendarClockIcon class="size-4" />
				</span>
				Shiftify
			</a>

			<nav aria-label="Main" class="hidden items-center gap-1 text-sm md:flex">
				{#each items as item (item.label)}
					{#if item.soon}
						<span
							class="flex cursor-default items-center gap-1.5 rounded-md px-3 py-1.5 text-muted-foreground/70"
							title="Coming in a later phase"
							aria-disabled="true"
						>
							{item.label}
							<span class="rounded bg-muted px-1 text-[10px] tracking-wide uppercase">soon</span>
						</span>
					{:else}
						<a
							href={resolve(item.href)}
							aria-current={isActive(item.href) ? 'page' : undefined}
							class={cn(
								'rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
								isActive(item.href) && 'bg-muted font-medium text-foreground'
							)}
						>
							{item.label}
						</a>
					{/if}
				{/each}
			</nav>

			<div class="ml-auto flex items-center gap-3">
				{#if mock}
					<Badge
						variant="outline"
						class="gap-1 border-amber-300 bg-amber-50 text-amber-900"
						title="GraphQL requests are answered in the browser by the mock bff (config mock: true)"
					>
						<FlaskConicalIcon class="size-3" />
						Mock API
					</Badge>
				{/if}

				<DropdownMenu.Root>
					<DropdownMenu.Trigger
						class="flex items-center gap-2 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
						aria-label="Account menu"
					>
						<Avatar.Root class="size-8">
							<Avatar.Fallback class="bg-primary/10 text-xs font-medium text-primary">
								{initials(auth.displayName)}
							</Avatar.Fallback>
						</Avatar.Root>
					</DropdownMenu.Trigger>
					<DropdownMenu.Content align="end" class="w-64">
						<DropdownMenu.Label class="flex flex-col gap-0.5 font-normal">
							<span class="text-sm font-medium text-foreground">{auth.displayName}</span>
							{#if auth.user?.profile.email}
								<span class="text-xs text-muted-foreground">{auth.user.profile.email}</span>
							{/if}
							<span class="mt-1.5 flex flex-wrap gap-1">
								{#each auth.claims.roles as role (role)}
									<Badge variant="secondary" class="capitalize">{role}</Badge>
								{:else}
									<Badge variant="outline">no Shiftify role</Badge>
								{/each}
							</span>
						</DropdownMenu.Label>
						<DropdownMenu.Separator />
						<DropdownMenu.Item onSelect={() => auth.logout()}>
							<LogOutIcon />
							Sign out
						</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</div>
		</div>

		<nav aria-label="Main (mobile)" class="flex gap-1 overflow-x-auto px-4 pb-2 text-sm md:hidden">
			{#each links as item (item.href)}
				<a
					href={resolve(item.href)}
					aria-current={isActive(item.href) ? 'page' : undefined}
					class={cn(
						'rounded-md px-3 py-1.5 whitespace-nowrap text-muted-foreground',
						isActive(item.href) && 'bg-muted font-medium text-foreground'
					)}
				>
					{item.label}
				</a>
			{/each}
		</nav>
	</header>

	<main class="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
		{@render children()}
	</main>
</div>
