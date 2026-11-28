<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { goto, onNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import { i18n } from '#lib/i18n/i18n.svelte.js';
	import { app } from '#lib/state/app.svelte.js';
	import { protectedAccounts } from '#lib/state/protected.svelte.js';
	import { session } from '#lib/state/session.svelte.js';
	import UpdatePrompt from '#lib/components/UpdatePrompt.svelte';
	import AccountSwitcher from '#lib/components/AccountSwitcher.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	i18n.init();
	const t = $derived(i18n.t);

	const publicRoutes = ['/', '/callback', '/privacy'];

	const nav = $derived([
		{ href: '/dashboard' as const, label: t.navOverview, icon: 'M3 11l9-7 9 7M5 9.5V20h14V9.5' },
		{ href: '/lists' as const, label: t.navLists, icon: 'M4 6h16M4 12h16M4 18h10' },
		{
			href: '/interactions' as const,
			label: t.navInteractions,
			icon: 'M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z'
		},
		{
			href: '/history' as const,
			label: t.navHistory,
			icon: 'M12 7v5l3 2M3.5 12a8.5 8.5 0 1 0 2.5-6M3 4v4h4'
		},
		{
			href: '/settings' as const,
			label: t.navSettings,
			icon: 'M12 15a3 3 0 100-6 3 3 0 000 6zm7.4-3a7.4 7.4 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 00-2-1.2L14.5 2h-4l-.4 2.6a7.5 7.5 0 00-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 000 2.4l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 002 1.2l.4 2.6h4l.4-2.6a7.5 7.5 0 002-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z'
		}
	]);

	onMount(async () => {
		await session.init();
	});

	// Protected accounts follow the active account.
	$effect(() => {
		if (session.current) void protectedAccounts.load(session.current.id);
	});

	// Without a session, protected routes go to sign-in.
	$effect(() => {
		if (session.ready && !session.current && !publicRoutes.includes(page.url.pathname)) {
			void goto(resolve('/'), { replace: true });
		}
	});

	// Smooth cross-fade between pages, like a native app (skipped for query-only changes).
	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		if (navigation.from?.url.pathname === navigation.to?.url.pathname) return;
		return new Promise<void>((done) => {
			let started = false;
			const transition = document.startViewTransition(async () => {
				started = true;
				done();
				await navigation.complete;
			});
			// A skipped transition rejects `ready`; that's expected, not an error.
			transition.ready.catch(() => {});
			// The browser must paint a frame before the transition starts. If it doesn't
			// (background tab, throttled webview), skip the animation rather than block
			// navigation.
			setTimeout(() => {
				if (started) return;
				transition.skipTransition();
				done();
			}, 250);
		});
	});

	let switcherOpen = $state(false);

	const showNav = $derived(session.current && !publicRoutes.includes(page.url.pathname));
</script>

<svelte:head>
	<link rel="icon" href={favicon} type="image/svg+xml" />
	<link rel="icon" href="/icons/favicon-32.png" type="image/png" sizes="32x32" />
	<meta name="theme-color" content="#f6f6fb" media="(prefers-color-scheme: light)" />
	<meta name="theme-color" content="#0f1020" media="(prefers-color-scheme: dark)" />
	<link rel="manifest" href="/manifest.webmanifest" />
	<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
	<meta name="mobile-web-app-capable" content="yes" />
	<meta name="apple-mobile-web-app-capable" content="yes" />
	<meta name="apple-mobile-web-app-title" content={t.appName} />
	<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
	<title>{t.appName}</title>
</svelte:head>

<div class="statusbar-fill" aria-hidden="true"></div>

{#if !app.online}
	<div
		class="sticky top-[env(safe-area-inset-top)] z-30 bg-surface-2 px-4 py-1.5 text-center text-xs text-muted"
		role="status"
	>
		{t.offlineBanner}
	</div>
{/if}

{#snippet navIcon(path: string, cls: string)}
	<svg
		viewBox="0 0 24 24"
		class={cls}
		fill="none"
		stroke="currentColor"
		stroke-width="1.8"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path d={path} />
	</svg>
{/snippet}

{#if showNav && session.current}
	<!-- Desktop (≥1024px): fixed sidebar, like a desktop app -->
	<aside
		class="app-nav fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-border bg-surface lg:flex"
	>
		<a href={resolve('/dashboard')} class="flex items-center gap-2.5 px-5 py-5 font-semibold">
			<img src="/icons/icon-192.png" alt="" class="h-8 w-8 rounded-lg" />
			{t.appName}
		</a>
		<nav class="flex-1 space-y-0.5 px-3" aria-label={t.mainMenu}>
			{#each nav as item (item.href)}
				{@const active = page.url.pathname === item.href}
				<a
					href={resolve(item.href)}
					class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm {active
						? 'bg-surface-2 font-medium text-fg'
						: 'text-muted hover:bg-surface-2 hover:text-fg'}"
					aria-current={active ? 'page' : undefined}
				>
					{@render navIcon(item.icon, 'h-5 w-5')}
					{item.label}
				</a>
			{/each}
		</nav>
		<button
			class="m-3 flex items-center gap-3 rounded-lg p-2 text-left hover:bg-surface-2"
			onclick={() => (switcherOpen = true)}
			title={t.switchAccount}
		>
			<Avatar src={session.current.avatar} size="h-9 w-9" />
			<span class="min-w-0 flex-1">
				<span class="block truncate text-sm font-medium">{session.current.displayName}</span>
				<span class="block truncate text-xs text-muted">
					@{session.current.acct}@{session.current.instance}
				</span>
			</span>
			{@render navIcon('M8 9l4-4 4 4M8 15l4 4 4-4', 'h-4 w-4 shrink-0 text-muted')}
		</button>
	</aside>
{/if}

<main
	class="pt-[max(1rem,env(safe-area-inset-top))] lg:pt-8 {showNav
		? 'pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-12 lg:pl-60'
		: 'pb-10'}"
>
	<div class="mx-auto max-w-5xl px-4 {showNav ? 'lg:max-w-6xl lg:px-8' : ''}">
		{#if session.ready}
			{@render children()}
		{/if}
	</div>
</main>

{#if showNav}
	<!-- Phones and tablets: bottom tab bar within thumb reach -->
	<nav
		class="app-nav fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
		aria-label={t.mainMenu}
	>
		<div class="mx-auto grid max-w-lg grid-cols-5">
			{#each nav as item (item.href)}
				{@const active = page.url.pathname === item.href}
				<a
					href={resolve(item.href)}
					class="flex flex-col items-center gap-1 py-2.5 text-xs {active
						? 'text-accent'
						: 'text-muted'}"
					aria-current={active ? 'page' : undefined}
				>
					{@render navIcon(item.icon, 'h-6 w-6')}
					{item.label}
				</a>
			{/each}
		</div>
	</nav>
{/if}

{#if switcherOpen}
	<AccountSwitcher onclose={() => (switcherOpen = false)} />
{/if}

<UpdatePrompt />
