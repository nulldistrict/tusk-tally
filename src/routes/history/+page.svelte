<script lang="ts">
	import { resolve } from '$app/paths';
	import { diff, type SnapshotDiff } from '#lib/analysis.js';
	import AccountRow from '#lib/components/AccountRow.svelte';
	import { db } from '#lib/db.js';
	import { i18n } from '#lib/i18n/i18n.svelte.js';
	import { scan } from '#lib/state/scan.svelte.js';
	import { session } from '#lib/state/session.svelte.js';
	import { snapshots } from '#lib/state/snapshots.svelte.js';

	const t = $derived(i18n.t);
	const s = $derived(session.current!);

	$effect(() => {
		if (session.current) void snapshots.load(session.current.id, scan.version);
	});

	/** Newest first for the pickers and the list. */
	const scans = $derived([...snapshots.history].reverse());

	let fromId = $state<number | null>(null);
	let toId = $state<number | null>(null);
	let result = $state.raw<SnapshotDiff | null>(null);
	let loadingDiff = $state(false);
	let expanded = $state<Record<string, boolean>>({});

	// Default: previous vs latest. Re-pick when the chosen scans no longer exist.
	$effect(() => {
		const ids = new Set(scans.map((x) => x.id));
		if (toId === null || !ids.has(toId)) toId = scans[0]?.id ?? null;
		if (fromId === null || !ids.has(fromId)) fromId = scans[1]?.id ?? null;
	});

	$effect(() => {
		const a = fromId;
		const b = toId;
		result = null;
		expanded = {};
		if (a === null || b === null || a === b) return;
		loadingDiff = true;
		let stale = false;
		void Promise.all([db.snapshots.get(a), db.snapshots.get(b)]).then(([x, y]) => {
			if (stale) return;
			loadingDiff = false;
			if (!x || !y) return;
			// Always compare older → newer, whichever way they were picked.
			result = x.takenAt <= y.takenAt ? diff(x, y) : diff(y, x);
		});
		return () => {
			stale = true;
		};
	});

	const sections = $derived(
		result
			? [
					{ key: 'gained', title: t.gainedFollowers, list: result.newFollowers, tone: 'text-good' },
					{
						key: 'lost',
						title: t.lostFollowersHistory,
						list: result.lostFollowers,
						tone: 'text-bad'
					},
					{ key: 'started', title: t.startedFollowing, list: result.newFollowing, tone: '' },
					{ key: 'stopped', title: t.stoppedFollowing, list: result.lostFollowing, tone: '' }
				]
			: []
	);
	const noDiff = $derived(result !== null && sections.every((x) => x.list.length === 0));

	async function remove(id: number) {
		if (!confirm(t.confirmDeleteScan)) return;
		await db.snapshots.delete(id);
		scan.version++;
	}
</script>

<div class="space-y-5 py-2">
	<div>
		<h1 class="text-xl font-semibold">{t.historyTitle}</h1>
		<p class="text-sm text-muted">{t.historyHint}</p>
	</div>

	{#if scans.length < 2}
		<div class="card p-6 text-center">
			<p class="text-muted">{t.needTwoScans}</p>
			<a href={resolve('/dashboard')} class="mt-4 btn-primary">{t.goToOverview}</a>
		</div>
	{:else}
		<section class="grid gap-3 card p-4 sm:grid-cols-2">
			<label class="space-y-1 text-sm">
				<span class="text-muted">{t.compareFrom}</span>
				<select class="input" bind:value={fromId}>
					{#each scans as x (x.id)}
						<option value={x.id}>{i18n.dateTime(x.takenAt)}</option>
					{/each}
				</select>
			</label>
			<label class="space-y-1 text-sm">
				<span class="text-muted">{t.compareTo}</span>
				<select class="input" bind:value={toId}>
					{#each scans as x (x.id)}
						<option value={x.id}>{i18n.dateTime(x.takenAt)}</option>
					{/each}
				</select>
			</label>
		</section>

		{#if fromId === toId}
			<p class="text-sm text-muted">{t.sameScan}</p>
		{:else if loadingDiff}
			<div class="flex justify-center py-6">
				<div
					class="h-8 w-8 animate-spin rounded-full border-4 border-surface-2 border-t-accent"
				></div>
			</div>
		{:else if result}
			<section class="grid grid-cols-2 gap-3 md:grid-cols-4">
				{#each sections as sec (sec.key)}
					<div class="card p-4">
						<p class="text-sm text-muted">{sec.title}</p>
						<p class="mt-1 text-2xl font-semibold tabular-nums {sec.tone}">
							{i18n.num(sec.list.length)}
						</p>
					</div>
				{/each}
			</section>

			{#if noDiff}
				<p class="text-sm text-muted">{t.noDifferences}</p>
			{/if}

			{#each sections.filter((x) => x.list.length) as sec (sec.key)}
				<section class="overflow-hidden card">
					<h2 class="border-b border-border px-4 py-3 font-semibold">
						{sec.title}
						<span class="text-muted">({i18n.num(sec.list.length)})</span>
					</h2>
					<div class="divide-y divide-border">
						{#each sec.list.slice(0, expanded[sec.key] ? undefined : 5) as a (a.id)}
							<AccountRow account={a} home={s.instance} />
						{/each}
					</div>
					{#if sec.list.length > 5 && !expanded[sec.key]}
						<div class="border-t border-border p-3">
							<button
								class="btn-ghost w-full"
								onclick={() => (expanded = { ...expanded, [sec.key]: true })}
							>
								{t.showAll}
							</button>
						</div>
					{/if}
				</section>
			{/each}
		{/if}
	{/if}

	{#if scans.length > 0}
		<section class="overflow-hidden card">
			<h2 class="border-b border-border px-4 py-3 font-semibold">{t.allScans}</h2>
			<ul class="divide-y divide-border">
				{#each scans as x (x.id)}
					<li class="flex items-center gap-3 px-4 py-2.5">
						<div class="min-w-0 flex-1">
							<p class="text-sm font-medium">{i18n.dateTime(x.takenAt)}</p>
							<p class="text-xs text-muted">{t.scanSummary(x.followers, x.following)}</p>
						</div>
						<button
							class="rounded-lg p-2 text-muted active:bg-surface-2 pointer-fine:hover:text-bad"
							onclick={() => remove(x.id)}
							aria-label={t.deleteScan}
							title={t.deleteScan}
						>
							<svg
								viewBox="0 0 24 24"
								class="h-5 w-5"
								fill="none"
								stroke="currentColor"
								stroke-width="1.8"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
							>
								<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
							</svg>
						</button>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>
