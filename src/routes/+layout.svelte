<script lang="ts">
	import './layout.css';
	import Keycloak from 'keycloak-js';
	import { onMount, setContext } from 'svelte';
	import { page } from '$app/state';
	import { CalendarDays, ChartNoAxesCombined, CircleHelp, LogOut, Settings2, UsersRound } from '@lucide/svelte';
	import { roleFromToken, SESSION_KEY, type AuthState } from '#lib/auth/session.svelte.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const navigation = [
		{ href: '/availability', label: 'My availability', icon: CalendarDays, roles: ['employee', 'manager'] },
		{ href: '/team-availability', label: 'Team availability', icon: UsersRound, roles: ['admin'] },
		{ href: '/employees', label: 'Employees', icon: UsersRound, roles: ['admin'] },
		{ href: '/schedule', label: 'Schedule', icon: ChartNoAxesCombined, comingSoon: true }
	];
	const session = $state<AuthState>({ status: 'loading', client: null, name: '', role: null, error: '' });
	setContext(SESSION_KEY, session);
	const visibleNavigation = $derived(navigation.filter((item) =>
		!item.comingSoon && (!item.roles || item.roles.includes(session.role ?? ''))
	));
	const mobileNavigation = $derived(visibleNavigation);

	onMount(async () => {
		try {
			const origin = window.location.origin;
			const defaultKeycloakUrl = origin === 'http://localhost:5173' ? 'http://localhost/auth' : `${origin}/auth`;
			const client = new Keycloak({
				url: import.meta.env.VITE_KEYCLOAK_URL || defaultKeycloakUrl,
				realm: 'shiftify-dev',
				clientId: 'web'
			});
			await client.init({ onLoad: 'login-required', pkceMethod: 'S256', checkLoginIframe: false });
			if (!client.authenticated) throw new Error('Keycloak did not establish a session.');
			session.client = client;
			session.role = roleFromToken(client.tokenParsed);
			session.name = client.tokenParsed?.name ?? client.tokenParsed?.preferred_username ?? 'Shiftify user';
			session.status = 'authenticated';
		} catch (error) {
			session.error = error instanceof Error ? error.message : 'Could not connect to Keycloak.';
			session.status = 'error';
		}
	});
</script>

<svelte:head>
	<title>Shiftify · Availability</title>
	<meta name="description" content="Share your weekly availability with your team in Shiftify." />
</svelte:head>

{#if session.status !== 'authenticated'}
	<div class="auth-state" role="status">
		<div class="auth-state-card">
			<span class="brand-mark"><CalendarDays size={20} /></span>
			<strong>{session.status === 'loading' ? 'Connecting to Shiftify…' : 'Could not sign in'}</strong>
			{#if session.status === 'error'}
				<p>{session.error}</p>
				<button onclick={() => window.location.reload()}>Try again</button>
			{:else}
				<p>Redirecting to the secure Shiftify sign-in.</p>
			{/if}
		</div>
	</div>
{:else}
<div class="app-shell">
	<aside class="sidebar" aria-label="Main navigation">
		<a class="brand" href={session.role === 'admin' ? '/employees' : '/availability'} aria-label="Shiftify home">
			<span class="brand-mark"><CalendarDays size={20} strokeWidth={2.2} /></span>
			<span class="brand-name">shiftify<span>.</span></span>
		</a>

		<div class="workspace-switcher">
			<div class="workspace-avatar">S</div>
			<div class="workspace-copy"><strong>Your organization</strong><span>Workspace</span></div>
			<span class="switcher-chevron">⌄</span>
		</div>

		<p class="nav-caption">WORKSPACE</p>
		<nav class="primary-nav">
		{#each visibleNavigation as item (item.href)}
				{@const Icon = item.icon}
				{#if item.comingSoon}
					<div class="nav-item disabled" aria-disabled="true">
						<Icon size={18} strokeWidth={1.8} /><span>{item.label}</span><span class="soon-label">SOON</span>
					</div>
				{:else}
				<a href={item.href} class:active={page.url.pathname === item.href} aria-current={page.url.pathname === item.href ? 'page' : undefined}>
					<Icon size={18} strokeWidth={1.8} />
					<span>{item.label}</span>
				</a>
				{/if}
			{/each}
		</nav>

		<div class="sidebar-spacer"></div>
		<div class="sidebar-bottom">
			<a class="sidebar-link" href="mailto:support@shiftify.local"><CircleHelp size={18} /><span>Help centre</span></a>
			<div class="sidebar-link disabled" aria-disabled="true"><Settings2 size={18} /><span>Settings</span><span class="soon-label">SOON</span></div>
			<div class="profile-card">
			<div class="profile-avatar">{session.name.slice(0, 1).toUpperCase()}</div>
			<div class="profile-copy"><strong>{session.name}</strong><span>{session.role ?? 'User'}</span></div>
			<button class="logout-button" aria-label="Sign out" onclick={() => session.client?.logout({ redirectUri: window.location.origin })}><LogOut size={16} /></button>
			</div>
		</div>
	</aside>

	<div class="mobile-topbar">
		<a class="brand" href={session.role === 'admin' ? '/employees' : '/availability'}><span class="brand-mark"><CalendarDays size={19} /></span><span class="brand-name">shiftify<span>.</span></span></a>
		<div class="mobile-user-actions"><div class="profile-avatar">{session.name.slice(0, 1).toUpperCase()}</div><button class="mobile-logout" aria-label="Sign out" onclick={() => session.client?.logout({ redirectUri: window.location.origin })}><LogOut size={15} /></button></div>
	</div>
	<nav class="mobile-nav" aria-label="Main navigation">
		{#each mobileNavigation as item (item.href)}
			{@const Icon = item.icon}
			<a href={item.href} class:active={page.url.pathname === item.href} aria-current={page.url.pathname === item.href ? 'page' : undefined}>
				<Icon size={16} strokeWidth={1.8} /><span>{item.label}</span>
			</a>
		{/each}
	</nav>

	<main class="main-content">
		<header class="topbar">
			<div class="breadcrumbs"><span>Workspace</span><span class="breadcrumb-slash">/</span><strong>{page.url.pathname === '/team-availability' ? 'Team availability' : page.url.pathname === '/employees' ? 'Employees' : 'My availability'}</strong></div>
			<div class="topbar-actions">
			<div class="environment-label"><span></span> CONNECTED</div>
				<button class="icon-action" aria-label="Help"><CircleHelp size={18} /></button>
				<div class="profile-avatar top-avatar">{session.name.slice(0, 1).toUpperCase()}</div>
			</div>
		</header>
		<div class="page-content">{@render children()}</div>
	</main>
</div>
{/if}

<style>
	.auth-state { min-height: 100vh; display: grid; place-items: center; background: #f7f8fa; color: #202532; }
	.auth-state-card { width: min(22rem, calc(100vw - 2rem)); display: grid; justify-items: center; gap: 0.75rem; border: 1px solid #e8ebef; border-radius: 1rem; background: #fff; padding: 2rem; text-align: center; box-shadow: 0 12px 40px rgb(22 29 44 / 5%); }
	.auth-state-card strong { font-size: 1rem; }
	.auth-state-card p { margin: 0; color: #798190; font-size: 0.8rem; }
	.auth-state-card button { border: 0; border-radius: 0.6rem; background: #303e69; color: #fff; padding: 0.6rem 1rem; font: inherit; cursor: pointer; }
	.app-shell { min-height: 100vh; display: flex; background: #f7f8fa; color: #202532; }
	.sidebar { width: 248px; flex: 0 0 248px; display: flex; flex-direction: column; padding: 1.5rem 1rem 1rem; border-right: 1px solid #e8ebef; background: #fff; }
	.brand { display: flex; align-items: center; gap: 0.65rem; padding: 0 0.55rem; text-decoration: none; color: inherit; }
	.brand-mark { width: 2rem; height: 2rem; display: grid; place-items: center; border-radius: 0.7rem; background: #303e69; color: #fff; }
	.brand-name { font-size: 1.22rem; font-weight: 760; letter-spacing: -0.07em; }
	.brand-name span { color: #d78c59; }
	.workspace-switcher { display: flex; align-items: center; gap: 0.65rem; margin: 2rem 0.15rem 2rem; padding: 0.7rem; border: 1px solid #eaedf1; border-radius: 0.85rem; }
	.workspace-avatar { width: 2rem; height: 2rem; display: grid; place-items: center; border-radius: 0.55rem; background: #f4e3d3; color: #955d3e; font-weight: 700; }
	.workspace-copy,.profile-copy { display: grid; min-width: 0; gap: 0.12rem; }
	.workspace-copy strong,.profile-copy strong { overflow: hidden; color: #252b36; font-size: 0.76rem; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
	.workspace-copy span,.profile-copy span { color: #89909d; font-size: 0.68rem; }
	.switcher-chevron { margin-left: auto; color: #818896; font-size: 1.25rem; }
	.nav-caption { margin: 0 0.7rem 0.55rem; color: #a0a6b0; font-size: 0.62rem; font-weight: 700; letter-spacing: 0.12em; }
	.primary-nav { display: grid; gap: 0.22rem; }
	.primary-nav a,.nav-item,.sidebar-link { min-height: 2.55rem; display: flex; align-items: center; gap: 0.75rem; border-radius: 0.65rem; padding: 0 0.7rem; color: #687080; text-decoration: none; font-size: 0.78rem; font-weight: 550; }
	.primary-nav a:hover,.sidebar-link:hover { background: #f6f7f9; color: #303e69; }
	.primary-nav a.active { background: #edf0f8; color: #303e69; font-weight: 680; }
	.nav-item.disabled,.sidebar-link.disabled { color: #a9afb9; cursor: default; }
	.soon-label { margin-left: auto; color: #a4a9b3; font-size: 0.52rem; font-weight: 700; letter-spacing: 0.07em; }
	.sidebar-spacer { flex: 1; min-height: 3rem; }
	.sidebar-bottom { display: grid; gap: 0.2rem; }
	.sidebar-link { min-height: 2.25rem; font-size: 0.72rem; }
	.profile-card { display: flex; align-items: center; gap: 0.65rem; margin-top: 0.65rem; padding: 0.8rem 0.4rem 0.1rem; border-top: 1px solid #edf0f2; }
	.profile-avatar { width: 2.15rem; height: 2.15rem; flex: 0 0 auto; display: grid; place-items: center; border-radius: 50%; background: #f0e5f7; color: #765493; font-size: 0.68rem; font-weight: 700; }
	.mobile-user-actions { display: flex; align-items: center; gap: 0.55rem; }
	.mobile-logout { display: grid; place-items: center; border: 0; border-radius: 0.5rem; background: transparent; color: #737b89; padding: 0.4rem; cursor: pointer; }
	.logout-button { margin-left: auto; display: grid; place-items: center; border: 0; border-radius: 0.5rem; background: transparent; color: #848b99; padding: 0.45rem; cursor: pointer; }
	.logout-button:hover { background: #f3f4f6; color: #303e69; }
	.main-content { min-width: 0; flex: 1; }
	.topbar { height: 4.2rem; display: flex; align-items: center; justify-content: space-between; gap: 1rem; border-bottom: 1px solid #e9ecf0; background: rgb(255 255 255 / 84%); padding: 0 2.25rem; }
	.breadcrumbs { display: flex; align-items: center; gap: 0.55rem; color: #969ca7; font-size: 0.73rem; }
	.breadcrumbs strong { color: #404756; font-weight: 600; }
	.breadcrumb-slash { color: #c4c8ce; }
	.topbar-actions { display: flex; align-items: center; gap: 0.8rem; }
	.environment-label { display: flex; align-items: center; gap: 0.4rem; border: 1px solid #dfe9e3; border-radius: 999px; background: #f5faf6; padding: 0.35rem 0.6rem; color: #55725f; font-size: 0.56rem; font-weight: 700; letter-spacing: 0.065em; }
	.environment-label span { width: 0.38rem; height: 0.38rem; border-radius: 50%; background: #6ca780; }
	.icon-action { display: grid; place-items: center; border: 0; background: transparent; color: #737b89; }
	.top-avatar { width: 1.9rem; height: 1.9rem; font-size: 0.62rem; }
	.page-content { width: min(100%, 1500px); margin-inline: auto; padding: 2.1rem 2.25rem 4rem; }
	.mobile-topbar { display: none; }
	.mobile-nav { display: none; }
	@media (max-width: 760px) {
		.app-shell { display: block; }
		.sidebar { display: none; }
		.mobile-topbar { height: 3.8rem; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #e9ecf0; background: #fff; padding-inline: 1rem; }
		.mobile-topbar .brand-mark { width: 1.8rem; height: 1.8rem; }
		.mobile-topbar .brand-name { font-size: 1.08rem; }
		.mobile-topbar .profile-avatar { width: 1.9rem; height: 1.9rem; }
		.mobile-nav { min-height: 2.85rem; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: stretch; gap: 0.3rem; border-bottom: 1px solid #e9ecf0; background: #fff; padding: 0.35rem 0.75rem; }
		.mobile-nav a { display: flex; align-items: center; justify-content: center; gap: 0.45rem; border-radius: 0.55rem; color: #78808d; text-decoration: none; font-size: 0.68rem; font-weight: 580; }
		.mobile-nav a.active { background: #edf0f8; color: #303e69; font-weight: 680; }
		.topbar { height: 3.3rem; padding-inline: 1rem; }
		.environment-label,.icon-action,.top-avatar { display: none; }
		.page-content { padding: 1.35rem 1rem 3rem; }
	}
</style>
