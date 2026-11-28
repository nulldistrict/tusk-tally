<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import {
		bots,
		busiest,
		hasMovedInfo,
		inactive,
		moved,
		postsPerDay,
		relations
	} from '#lib/analysis.js';
	import AccountRow from '#lib/components/AccountRow.svelte';
	import AccountTable from '#lib/components/AccountTable.svelte';
	import BulkDialog from '#lib/components/BulkDialog.svelte';
	import { accountsToCsv, saveFile } from '#lib/files.js';
	import { i18n } from '#lib/i18n/i18n.svelte.js';
	import { FOLLOW_SCOPE, hasScope, scopesWith, startLogin } from '#lib/mastodon/oauth.js';
	import type { DialogMode } from '#lib/state/bulk.svelte.js';
	import { protectedAccounts } from '#lib/state/protected.svelte.js';
	import { scan } from '#lib/state/scan.svelte.js';
	import { session } from '#lib/state/session.svelte.js';
	import { snapshots } from '#lib/state/snapshots.svelte.js';
	import { desktop } from '#lib/state/viewport.svelte.js';
	import type { MiniAccount, SortKey } from '#lib/types.js';

	const PAGE = 100;
	const t = $derived(i18n.t);

	$effect(() => {
		if (session.current) void snapshots.load(session.current.id, scan.version);
	});

	// ---- Tabs ----
	const TAB_IDS = [
		'notFollowingBack',
		'fans',
		'mutuals',
		'inactive',
		'moved',
		'busiest',
		'protected',
		'bots',
		'followers',
		'following'
	] as const;
	type TabId = (typeof TAB_IDS)[number];

	const tabInfo = $derived<Record<TabId, { label: string; desc: string }>>({
		notFollowingBack: { label: t.tabNotFollowingBack, desc: t.descNotFollowingBack },
		fans: { label: t.tabFans, desc: t.descFans },
		mutuals: { label: t.tabMutuals, desc: t.descMutuals },
		inactive: { label: t.tabInactive, desc: t.descInactive },
		moved: { label: t.tabMoved, desc: t.descMoved },
		busiest: { label: t.tabBusiest, desc: t.descBusiest },
		protected: { label: t.tabProtected, desc: t.descProtected },
		bots: { label: t.tabBots, desc: t.descBots },
		followers: { label: t.tabFollowers, desc: t.descFollowers },
		following: { label: t.tabFollowing, desc: t.descFollowing }
	});

	const tab = $derived<TabId>(
		TAB_IDS.find((id) => id === page.url.searchParams.get('tab')) ?? 'notFollowingBack'
	);

	/** All lists computed once; used for the current list and the counts. */
	const lists = $derived.by((): Record<TabId, MiniAccount[]> => {
		const s = snapshots.latest;
		const fresh = new Map((s ? [...s.following, ...s.followers] : []).map((a) => [a.id, a]));
		const protectedList = [...protectedAccounts.accounts.entries()].map(
			([id, a]) => fresh.get(id) ?? a
		);
		if (!s) {
			const empty: MiniAccount[] = [];
			return {
				notFollowingBack: empty,
				fans: empty,
				mutuals: empty,
				inactive: empty,
				moved: empty,
				busiest: empty,
				protected: protectedList,
				bots: empty,
				followers: empty,
				following: empty
			};
		}
		const rel = relations(s);
		const botList = [...bots(s.followers), ...bots(s.following)];
		return {
			notFollowingBack: rel.notFollowingBack,
			fans: rel.fans,
			mutuals: rel.mutuals,
			inactive: inactive(s.following),
			moved: moved(s.following),
			busiest: busiest(s.following),
			protected: protectedList,
			bots: botList.filter((a, i) => botList.findIndex((b) => b.id === a.id) === i),
			followers: s.followers,
			following: s.following
		};
	});
	const source = $derived(lists[tab]);

	// ---- Actions available per list ----
	type Action = 'export' | 'protect' | 'unprotect' | 'unfollow' | 'migrate' | 'follow';
	const tabActions: Record<TabId, Action[]> = {
		notFollowingBack: ['export', 'protect', 'unfollow'],
		mutuals: ['export', 'protect', 'unfollow'],
		inactive: ['export', 'protect', 'unfollow'],
		busiest: ['export', 'protect', 'unfollow'],
		following: ['export', 'protect', 'unfollow'],
		moved: ['export', 'unfollow', 'migrate'],
		protected: ['export', 'unprotect'],
		fans: ['export', 'follow'],
		bots: ['export'],
		followers: ['export']
	};
	const actions = $derived(tabActions[tab]);

	// ---- Search & sort ----
	let query = $state('');
	let sort = $state<SortKey>('activity');
	let limit = $state(PAGE);
	let notice = $state<string | null>(null);
	let searchInput = $state<HTMLInputElement>();

	const filtered = $derived.by(() => {
		const q = query.trim().toLocaleLowerCase(i18n.tag);
		const list = q
			? source.filter(
					(a) =>
						a.acct.toLocaleLowerCase(i18n.tag).includes(q) ||
						a.displayName.toLocaleLowerCase(i18n.tag).includes(q)
				)
			: [...source];
		const lastAt = (a: MiniAccount) => (a.lastStatusAt ? Date.parse(a.lastStatusAt) : 0);
		if (sort === 'activity') list.sort((a, b) => lastAt(a) - lastAt(b));
		else if (sort === 'followers') list.sort((a, b) => b.followersCount - a.followersCount);
		else if (sort === 'rate') list.sort((a, b) => postsPerDay(b) - postsPerDay(a));
		else list.sort((a, b) => a.displayName.localeCompare(b.displayName, i18n.tag));
		return list;
	});

	const showMovedRescanHint = $derived(
		tab === 'moved' && snapshots.latest !== null && !hasMovedInfo(snapshots.latest.following)
	);

	$effect(() => {
		void tab;
		void query;
		void sort;
		limit = PAGE;
	});

	// Keep the active chip visible in the horizontally scrolling tab bar (phones).
	$effect(() => {
		void tab;
		if (desktop.current) return;
		requestAnimationFrame(() =>
			document
				.querySelector('[role="tab"][aria-selected="true"]')
				?.scrollIntoView({ inline: 'center', block: 'nearest' })
		);
	});

	function selectTab(id: TabId) {
		void goto(resolve(`/lists?tab=${id}`), { replace: true, reset: false });
	}

	// ---- Selection ----
	const PENDING_SELECTION_KEY = 'mastodon-analyzer:pending-bulk';
	/** Phones toggle a selection mode; on desktop checkboxes are always shown. */
	let selectMode = $state(false);
	const selecting = $derived(desktop.current || selectMode);
	let dialogMode = $state<DialogMode | null>(null);
	let restoreMode = $state<DialogMode | null>(null);
	let lastToggled: string | null = null;
	const selected = new SvelteSet<string>();

	/** Protected accounts can't be picked for lists whose actions unfollow. */
	const isLocked = (a: MiniAccount) =>
		(actions.includes('unfollow') || actions.includes('migrate')) && protectedAccounts.has(a.id);

	const selectedAccounts = $derived(source.filter((a) => selected.has(a.id) && !isLocked(a)));
	const selectableFiltered = $derived(filtered.filter((a) => !isLocked(a)));
	const allState = $derived.by(() => {
		const n = selectableFiltered.filter((a) => selected.has(a.id)).length;
		return n === 0 ? 'none' : n === selectableFiltered.length ? 'all' : 'some';
	});

	// Changing lists clears the selection; "Most active" defaults to posts/day.
	let prevTab: TabId | null = null;
	$effect(() => {
		const current = tab;
		if (prevTab !== null && prevTab !== current) {
			selected.clear();
			selectMode = false;
			notice = null;
			lastToggled = null;
			if (current === 'busiest') sort = 'rate';
			else if (sort === 'rate') sort = 'activity';
		}
		prevTab = current;
	});

	/** Toggle one account; with `range` (shift-click) apply to everything since the last click. */
	function toggle(id: string, range = false) {
		const target = !selected.has(id);
		if (range && lastToggled) {
			const ids = selectableFiltered.map((a) => a.id);
			const from = ids.indexOf(lastToggled);
			const to = ids.indexOf(id);
			if (from !== -1 && to !== -1) {
				const [lo, hi] = from < to ? [from, to] : [to, from];
				for (const x of ids.slice(lo, hi + 1)) {
					if (target) selected.add(x);
					else selected.delete(x);
				}
				lastToggled = id;
				return;
			}
		}
		if (target) selected.add(id);
		else selected.delete(id);
		lastToggled = id;
	}

	function toggleAllFiltered() {
		if (allState === 'all') for (const a of selectableFiltered) selected.delete(a.id);
		else for (const a of selectableFiltered) selected.add(a.id);
	}

	function clearSelection() {
		selected.clear();
		lastToggled = null;
	}

	function stopSelecting() {
		selectMode = false;
		clearSelection();
	}

	function sortBy(key: SortKey) {
		sort = key;
	}

	async function exportAccounts(list: MiniAccount[]) {
		const s = session.current!;
		const date = new Date().toISOString().slice(0, 10);
		await saveFile(accountsToCsv(list, s.instance), `${s.acct}-${tab}-${date}.csv`);
	}

	async function act(action: Action) {
		const s = session.current!;
		const list = selectedAccounts;
		if (list.length === 0) return;
		if (action === 'export') {
			await exportAccounts(list);
		} else if (action === 'protect') {
			await protectedAccounts.add(s.id, list);
			notice = t.protectedAdded(list.length);
			stopSelecting();
		} else if (action === 'unprotect') {
			await protectedAccounts.remove(
				s.id,
				list.map((a) => a.id)
			);
			notice = t.protectedRemoved(list.length);
			stopSelecting();
		} else {
			dialogMode = action;
		}
	}

	/** Saves the selection while we go to the instance for permission. */
	async function requestWritePermission() {
		sessionStorage.setItem(
			PENDING_SELECTION_KEY,
			JSON.stringify({ tab, ids: [...selected], mode: dialogMode, at: Date.now() })
		);
		const s = session.current!;
		await startLogin(s.instance, scopesWith(s, FOLLOW_SCOPE), `/lists?tab=${tab}`);
	}

	onMount(() => {
		const raw = sessionStorage.getItem(PENDING_SELECTION_KEY);
		sessionStorage.removeItem(PENDING_SELECTION_KEY);
		if (!raw) return;
		try {
			const saved = JSON.parse(raw) as {
				tab: TabId;
				ids: string[];
				mode: DialogMode | null;
				at: number;
			};
			if (Date.now() - saved.at > 30 * 60 * 1000 || saved.tab !== tab) return;
			for (const id of saved.ids) selected.add(id);
			selectMode = true;
			if (hasScope(session.current!, FOLLOW_SCOPE)) restoreMode = saved.mode ?? 'unfollow';
		} catch {
			/* corrupt entry: ignore */
		}
	});

	// Back from granting permission: reopen the confirmation once data is loaded.
	$effect(() => {
		if (restoreMode && selectedAccounts.length > 0) {
			dialogMode = restoreMode;
			restoreMode = null;
		}
	});

	// Desktop keyboard shortcuts: "/" search, Esc clear selection, Ctrl/Cmd+A select all.
	function onKeydown(e: KeyboardEvent) {
		if (!desktop.current || dialogMode) return;
		const typing = (e.target as HTMLElement).closest('input, textarea, select');
		if (e.key === '/' && !typing) {
			e.preventDefault();
			searchInput?.focus();
		} else if (e.key === 'Escape') {
			if (typing) (e.target as HTMLElement).blur();
			else clearSelection();
		} else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !typing) {
			e.preventDefault();
			for (const a of selectableFiltered) selected.add(a.id);
		}
	}

	const actionLabel = (a: Action) =>
		({
			export: t.exportCsv,
			protect: t.actionProtect,
			unprotect: t.actionUnprotect,
			unfollow: t.actionUnfollow,
			migrate: t.actionMigrate,
			follow: t.actionFollowBack
		})[a];

	const actionClass = (a: Action) =>
		a === 'unfollow'
			? 'btn-danger'
			: a === 'migrate' || a === 'follow'
				? 'btn-primary'
				: 'btn-ghost';
</script>

<svelte:window onkeydown={onKeydown} />

{#snippet downloadIcon(cls: string)}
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
		<path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14" />
	</svg>
{/snippet}

<div class="py-2 {!desktop.current && selectMode && selected.size ? 'pb-24' : ''}">
	<h1 class="mb-4 text-xl font-semibold lg:text-2xl">{t.navLists}</h1>

	{#if !snapshots.latest && tab !== 'protected'}
		<div class="card p-6 text-center">
			<p class="text-muted">{t.needScan}</p>
			<a href={resolve('/dashboard')} class="mt-4 btn-primary">{t.goToOverview}</a>
		</div>
	{:else}
		<div class="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-8">
			<!-- Desktop: vertical list navigation with counts -->
			<nav class="sticky top-8 hidden space-y-0.5 lg:block" aria-label={t.navLists}>
				{#each TAB_IDS as id (id)}
					{@const active = tab === id}
					<button
						class="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm {active
							? 'bg-surface-2 font-medium text-fg'
							: 'text-muted hover:bg-surface-2 hover:text-fg'}"
						aria-current={active ? 'page' : undefined}
						onclick={() => selectTab(id)}
					>
						<span class="truncate">{tabInfo[id].label}</span>
						<span class="text-xs tabular-nums {active ? 'text-fg' : ''}">
							{i18n.num(lists[id].length)}
						</span>
					</button>
				{/each}
			</nav>

			<div class="min-w-0 space-y-4">
				<!-- Phones: horizontally scrolling chips -->
				<div class="-mx-4 [scrollbar-width:none] overflow-x-auto px-4 lg:hidden" role="tablist">
					<div class="flex w-max gap-2">
						{#each TAB_IDS as id (id)}
							<button
								role="tab"
								aria-selected={tab === id}
								class="flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap {tab ===
								id
									? 'border-accent bg-accent text-accent-fg'
									: 'border-border bg-surface text-fg'}"
								onclick={() => selectTab(id)}
							>
								{tabInfo[id].label}
								<span class="text-xs opacity-70">{i18n.num(lists[id].length)}</span>
							</button>
						{/each}
					</div>
				</div>

				<div>
					<h2 class="hidden text-lg font-semibold lg:block">{tabInfo[tab].label}</h2>
					<p class="text-sm text-muted">{tabInfo[tab].desc}</p>
				</div>
				{#if showMovedRescanHint}
					<p class="rounded-xl bg-surface-2 p-3 text-sm">{t.descMovedRescan}</p>
				{/if}
				{#if notice}
					<p class="text-sm text-good" role="status">{notice}</p>
				{/if}

				{#if desktop.current}
					<!-- Desktop toolbar: search on the left, actions on the right -->
					<div
						class="sticky top-0 z-10 -mx-2 flex min-h-12 items-center gap-2 bg-bg/95 px-2 py-2 backdrop-blur"
					>
						<input
							bind:this={searchInput}
							class="input w-72"
							type="search"
							placeholder="{t.searchPlaceholder}  /"
							bind:value={query}
						/>
						<span class="flex-1"></span>
						{#if selectedAccounts.length > 0}
							<span class="text-sm font-medium">{t.selectedCount(selectedAccounts.length)}</span>
							<button class="btn-ghost" onclick={clearSelection}>{t.clearSelection}</button>
							<span class="mx-1 h-5 w-px bg-border" aria-hidden="true"></span>
							{#each actions as action (action)}
								<button class={actionClass(action)} onclick={() => act(action)}>
									{#if action === 'export'}{@render downloadIcon('h-4 w-4')}{/if}
									{actionLabel(action)}
								</button>
							{/each}
						{:else}
							<button
								class="btn-ghost"
								onclick={() => exportAccounts(filtered)}
								disabled={filtered.length === 0}
							>
								{@render downloadIcon('h-4 w-4')}
								{t.exportCsv}
							</button>
						{/if}
					</div>

					<section class="overflow-hidden card">
						{#if filtered.length === 0}
							<p class="p-8 text-center text-sm text-muted">{t.noAccounts}</p>
						{:else}
							<AccountTable
								accounts={filtered.slice(0, limit)}
								home={session.current!.instance}
								selectable={true}
								isSelected={(id: string) => selected.has(id)}
								{isLocked}
								isProtected={(id: string) => protectedAccounts.has(id)}
								ontoggle={toggle}
								{allState}
								ontoggleall={toggleAllFiltered}
								{sort}
								onsort={sortBy}
							/>
							{#if filtered.length > limit}
								<div class="border-t border-border p-3 text-center">
									<button class="btn-ghost" onclick={() => (limit += PAGE)}>
										{t.showMore(filtered.length - limit)}
									</button>
								</div>
							{/if}
						{/if}
					</section>
					<p class="text-xs text-muted">
						{t.accountCount(filtered.length)} · {t.shortcutsHint}
					</p>
				{:else}
					<!-- Phones / tablets -->
					<div class="flex gap-2">
						<input
							class="input min-w-0 flex-1"
							type="search"
							placeholder={t.searchPlaceholder}
							bind:value={query}
						/>
						<select class="input w-auto" bind:value={sort} aria-label={t.sortLabel}>
							<option value="activity">{t.sortActivity}</option>
							<option value="followers">{t.sortFollowers}</option>
							<option value="rate">{t.sortRate}</option>
							<option value="name">{t.sortName}</option>
						</select>
					</div>

					<section class="overflow-hidden card">
						<div
							class="flex min-h-12 items-center gap-1 border-b border-border px-4 py-1.5 text-sm"
						>
							<span
								class="flex-1 {selectMode && selectedAccounts.length
									? 'font-medium'
									: 'text-muted'}"
							>
								{selectMode && selectedAccounts.length
									? t.selectedCount(selectedAccounts.length)
									: t.accountCount(filtered.length)}
							</span>
							{#if filtered.length > 0 && !selectMode}
								<button
									class="rounded-lg p-2 text-muted active:bg-surface-2"
									onclick={() => exportAccounts(filtered)}
									aria-label={t.exportCsv}
									title={t.exportCsv}
								>
									{@render downloadIcon('h-5 w-5')}
								</button>
							{/if}
							{#if filtered.length > 0}
								{#if selectMode}
									<button class="rounded-lg px-2 py-1.5 text-accent" onclick={toggleAllFiltered}>
										{allState === 'all' ? t.deselectAll : t.selectAll}
									</button>
									<button class="rounded-lg px-2 py-1.5 text-muted" onclick={stopSelecting}>
										{t.cancel}
									</button>
								{:else}
									<button
										class="rounded-lg px-2 py-1.5 font-medium text-accent"
										onclick={() => (selectMode = true)}
									>
										{t.select}
									</button>
								{/if}
							{/if}
						</div>
						{#if filtered.length === 0}
							<p class="p-6 text-center text-sm text-muted">{t.noAccounts}</p>
						{:else}
							<div class="divide-y divide-border">
								{#each filtered.slice(0, limit) as a (a.id)}
									<AccountRow
										account={a}
										home={session.current!.instance}
										selectable={selecting}
										selected={selected.has(a.id)}
										isProtected={isLocked(a)}
										stat={sort === 'rate' ? t.perDay(postsPerDay(a)) : undefined}
										ontoggle={() => toggle(a.id)}
									/>
								{/each}
							</div>
							{#if filtered.length > limit}
								<div class="border-t border-border p-3">
									<button class="btn-ghost w-full" onclick={() => (limit += PAGE)}>
										{t.showMore(filtered.length - limit)}
									</button>
								</div>
							{/if}
						{/if}
					</section>
				{/if}
			</div>
		</div>
	{/if}
</div>

{#if !desktop.current && selectMode && selected.size > 0}
	<!-- Phones: selection bar just above the bottom tab bar -->
	<div class="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 px-4">
		<div
			class="mx-auto flex max-w-md items-center gap-2 rounded-2xl border border-border bg-surface p-2 shadow-lg"
		>
			{#each actions as action (action)}
				{#if action === 'export'}
					<button
						class="btn-ghost px-3"
						disabled={selectedAccounts.length === 0}
						onclick={() => act(action)}
						aria-label={t.exportCsv}
						title={t.exportCsv}
					>
						{@render downloadIcon('h-5 w-5')}
					</button>
				{:else}
					<button
						class="{actionClass(action)} flex-1 px-3 text-sm"
						disabled={selectedAccounts.length === 0}
						onclick={() => act(action)}
					>
						{actionLabel(action)}
					</button>
				{/if}
			{/each}
		</div>
	</div>
{/if}

{#if dialogMode && session.current}
	<BulkDialog
		session={session.current}
		accounts={selectedAccounts}
		mode={dialogMode}
		onclose={() => (dialogMode = null)}
		ondone={stopSelecting}
		onpermission={requestWritePermission}
	/>
{/if}
