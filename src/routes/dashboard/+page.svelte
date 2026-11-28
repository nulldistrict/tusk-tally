<script lang="ts">
	import Avatar from '#lib/components/Avatar.svelte';
	import { resolve } from '$app/paths';
	import {
		busiest,
		diff,
		inactive,
		instanceDistribution,
		moved,
		postsPerDay,
		relations
	} from '#lib/analysis.js';
	import AccountRow from '#lib/components/AccountRow.svelte';
	import AccountSwitcher from '#lib/components/AccountSwitcher.svelte';
	import Chart from '#lib/components/Chart.svelte';
	import InstallCard from '#lib/components/InstallCard.svelte';
	import { i18n } from '#lib/i18n/i18n.svelte.js';
	import { app } from '#lib/state/app.svelte.js';
	import { scan } from '#lib/state/scan.svelte.js';
	import { session } from '#lib/state/session.svelte.js';
	import { snapshots } from '#lib/state/snapshots.svelte.js';

	const t = $derived(i18n.t);
	const s = $derived(session.current!);
	let switcherOpen = $state(false);
	let showAll = $state(false);

	$effect(() => {
		if (session.current) void snapshots.load(session.current.id, scan.version);
	});

	const latest = $derived(snapshots.latest);
	const rel = $derived(latest ? relations(latest) : null);
	const changes = $derived(latest && snapshots.previous ? diff(snapshots.previous, latest) : null);
	const inactiveCount = $derived(latest ? inactive(latest.following).length : 0);
	const movedCount = $derived(latest ? moved(latest.following).length : 0);
	const topBusy = $derived(latest ? busiest(latest.following).slice(0, 5) : []);

	const stats = $derived(
		latest && rel
			? [
					{ label: t.statFollowers, value: latest.followers.length, tab: 'followers' },
					{ label: t.statFollowing, value: latest.following.length, tab: 'following' },
					{ label: t.statMutuals, value: rel.mutuals.length, tab: 'mutuals' },
					{
						label: t.statNotFollowingBack,
						value: rel.notFollowingBack.length,
						tab: 'notFollowingBack'
					}
				]
			: []
	);

	const historyOption = $derived({
		grid: { left: 8, right: 16, top: 32, bottom: 8, containLabel: true },
		tooltip: { trigger: 'axis' },
		legend: { top: 0, data: [t.statFollowers, t.statFollowing] },
		xAxis: { type: 'time', axisLabel: { hideOverlap: true } },
		yAxis: { type: 'value', scale: true, minInterval: 1 },
		series: [
			{
				name: t.statFollowers,
				type: 'line',
				smooth: true,
				showSymbol: snapshots.history.length < 30,
				data: snapshots.history.map((h) => [h.takenAt, h.followers])
			},
			{
				name: t.statFollowing,
				type: 'line',
				smooth: true,
				showSymbol: snapshots.history.length < 30,
				data: snapshots.history.map((h) => [h.takenAt, h.following])
			}
		]
	});

	const dist = $derived(
		latest ? instanceDistribution(latest.followers, s.instance, 8, t.other) : []
	);
	const distOption = $derived({
		grid: { left: 8, right: 24, top: 8, bottom: 8, containLabel: true },
		tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
		xAxis: { type: 'value', minInterval: 1 },
		yAxis: {
			type: 'category',
			inverse: true,
			data: dist.map((d) => d.name),
			axisLabel: { width: 110, overflow: 'truncate' }
		},
		series: [
			{
				type: 'bar',
				data: dist.map((d) => d.value),
				barMaxWidth: 18,
				itemStyle: { borderRadius: 4 }
			}
		]
	});

	const progressPct = $derived(
		scan.progress && scan.progress.total > 0
			? Math.min(100, Math.round((scan.progress.fetched / scan.progress.total) * 100))
			: 0
	);

	const canShare = typeof navigator !== 'undefined' && 'share' in navigator;
	async function share() {
		if (!latest || !rel) return;
		try {
			await navigator.share({
				text: t.shareText({
					handle: `@${s.acct}@${s.instance}`,
					followers: latest.followers.length,
					following: latest.following.length,
					mutuals: rel.mutuals.length,
					gained: changes?.newFollowers.length,
					lost: changes?.lostFollowers.length
				}),
				url: location.origin
			});
		} catch {
			/* user cancelled */
		}
	}
</script>

<div class="space-y-5 py-2">
	<!-- Profile header: tap to switch accounts -->
	<header class="flex items-center gap-3">
		<button
			class="-m-1 flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left active:bg-surface-2"
			onclick={() => (switcherOpen = true)}
			aria-label={t.switchAccount}
		>
			<Avatar src={s.avatar} size="h-12 w-12" />
			<span class="min-w-0 flex-1">
				<span class="flex items-center gap-1">
					<span class="truncate text-lg font-semibold">{s.displayName}</span>
					<svg
						viewBox="0 0 24 24"
						class="h-4 w-4 shrink-0 text-muted"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						aria-hidden="true"
					>
						<path d="M6 9l6 6 6-6" stroke-linecap="round" stroke-linejoin="round" />
					</svg>
				</span>
				<span class="block truncate text-sm text-muted">@{s.acct}@{s.instance}</span>
			</span>
		</button>
		{#if canShare && latest}
			<button class="btn-ghost px-3" onclick={share} aria-label={t.shareSummary}>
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
					<path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v14" />
				</svg>
			</button>
		{/if}
	</header>

	<InstallCard variant="banner" />

	<!-- Scan -->
	<section class="space-y-3 card p-4">
		{#if scan.running && scan.progress}
			<div class="flex items-center justify-between text-sm">
				<span>
					{scan.progress.phase === 'followers'
						? t.scanFollowers
						: scan.progress.phase === 'following'
							? t.scanFollowing
							: t.scanSaving}
				</span>
				<span class="text-muted tabular-nums">
					{i18n.num(scan.progress.fetched)} / {i18n.num(scan.progress.total)}
				</span>
			</div>
			<div class="h-2 overflow-hidden rounded-full bg-surface-2">
				<div
					class="h-full rounded-full bg-accent transition-[width]"
					style="width: {progressPct}%"
				></div>
			</div>
			{#if scan.progress.waitingMs > 0}
				<p class="text-sm text-muted">
					{t.rateLimitWait(Math.ceil(scan.progress.waitingMs / 1000))}
				</p>
			{/if}
			<button class="btn-ghost w-full" onclick={() => scan.cancel()}>{t.cancel}</button>
		{:else}
			<div class="flex items-center gap-3">
				<div class="min-w-0 flex-1 text-sm">
					{#if latest}
						<p class="text-muted">{t.lastScan}</p>
						<p class="font-medium">{i18n.dateTime(latest.takenAt)}</p>
					{:else}
						<p class="font-medium">{t.noScanYet}</p>
						<p class="text-muted">{t.firstScanHint}</p>
					{/if}
				</div>
				<button class="btn-primary" disabled={!app.online} onclick={() => scan.run(s)}>
					{latest ? t.rescan : t.startScan}
				</button>
			</div>
			{#if !app.online}
				<p class="text-xs text-muted">{t.offlineScan}</p>
			{/if}
		{/if}
		{#if scan.error}
			<p class="text-sm text-bad" role="alert">{scan.error}</p>
		{/if}
		{#if latest?.partial}
			<p class="text-xs text-muted">{t.partialNote}</p>
		{/if}
	</section>

	{#if latest && rel}
		<section class="grid grid-cols-2 gap-3 md:grid-cols-4">
			{#each stats as stat (stat.tab)}
				<a href={resolve(`/lists?tab=${stat.tab}`)} class="card p-4 active:bg-surface-2">
					<p class="text-sm text-muted">{stat.label}</p>
					<p class="mt-1 text-2xl font-semibold tabular-nums">{i18n.num(stat.value)}</p>
				</a>
			{/each}
		</section>

		<section class="grid gap-3 md:grid-cols-3">
			<a
				href={resolve('/lists?tab=fans')}
				class="flex items-center justify-between gap-3 card p-4 active:bg-surface-2"
			>
				<span class="text-sm">{t.cardFans}</span>
				<span class="font-semibold tabular-nums">{i18n.num(rel.fans.length)}</span>
			</a>
			<a
				href={resolve('/lists?tab=inactive')}
				class="flex items-center justify-between gap-3 card p-4 active:bg-surface-2"
			>
				<span class="text-sm">{t.cardInactive}</span>
				<span class="font-semibold tabular-nums">{i18n.num(inactiveCount)}</span>
			</a>
			<a
				href={resolve('/lists?tab=moved')}
				class="flex items-center justify-between gap-3 card p-4 active:bg-surface-2 {movedCount
					? 'border-accent'
					: ''}"
			>
				<span class="text-sm">{t.cardMoved}</span>
				<span class="font-semibold tabular-nums {movedCount ? 'text-accent' : ''}">
					{i18n.num(movedCount)}
				</span>
			</a>
		</section>

		<!-- Desktop: changes and busiest side by side -->
		<div class="grid gap-5 lg:grid-cols-2 lg:items-start">
			<!-- Changes since previous scan -->
			<section class="overflow-hidden card">
				<h2 class="border-b border-border px-4 py-3 font-semibold">{t.sinceLastScan}</h2>
				{#if changes}
					<div class="grid grid-cols-2 divide-x divide-border border-b border-border text-center">
						<div class="p-3">
							<p class="text-2xl font-semibold text-good tabular-nums">
								+{i18n.num(changes.newFollowers.length)}
							</p>
							<p class="text-xs text-muted">{t.newFollowersShort}</p>
						</div>
						<div class="p-3">
							<p class="text-2xl font-semibold text-bad tabular-nums">
								−{i18n.num(changes.lostFollowers.length)}
							</p>
							<p class="text-xs text-muted">{t.lostFollowersShort}</p>
						</div>
					</div>
					{#if changes.lostFollowers.length}
						<h3 class="px-4 pt-3 text-sm font-medium text-muted">{t.lostFollowers}</h3>
						<div class="divide-y divide-border">
							{#each changes.lostFollowers.slice(0, showAll ? undefined : 5) as a (a.id)}
								<AccountRow account={a} home={s.instance} />
							{/each}
						</div>
					{/if}
					{#if changes.newFollowers.length}
						<h3 class="px-4 pt-3 text-sm font-medium text-muted">{t.newFollowers}</h3>
						<div class="divide-y divide-border">
							{#each changes.newFollowers.slice(0, showAll ? undefined : 5) as a (a.id)}
								<AccountRow account={a} home={s.instance} />
							{/each}
						</div>
					{/if}
					{#if !showAll && (changes.lostFollowers.length > 5 || changes.newFollowers.length > 5)}
						<div class="border-t border-border p-3">
							<button class="btn-ghost w-full" onclick={() => (showAll = true)}>{t.showAll}</button>
						</div>
					{/if}
					{#if !changes.lostFollowers.length && !changes.newFollowers.length}
						<p class="p-4 text-sm text-muted">{t.noFollowerChanges}</p>
					{/if}
				{:else}
					<p class="p-4 text-sm text-muted">{t.changesHint}</p>
				{/if}
			</section>

			<!-- Busiest accounts you follow -->
			{#if topBusy.length}
				<section class="overflow-hidden card">
					<div class="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
						<div class="min-w-0">
							<h2 class="font-semibold">{t.busiestTitle}</h2>
							<p class="text-xs text-muted">{t.busiestHint}</p>
						</div>
						<a href={resolve('/lists?tab=busiest')} class="shrink-0 text-sm text-accent">
							{t.seeAll}
						</a>
					</div>
					<div class="divide-y divide-border">
						{#each topBusy as a (a.id)}
							<AccountRow account={a} home={s.instance} stat={t.perDay(postsPerDay(a))} />
						{/each}
					</div>
				</section>
			{/if}
		</div>

		<section class="grid gap-3 md:grid-cols-2">
			<div class="min-w-0 card p-4">
				<h2 class="mb-2 font-semibold">{t.overTime}</h2>
				{#if snapshots.history.length >= 2}
					<Chart option={historyOption} label={t.chartHistoryLabel} />
				{:else}
					<p class="py-10 text-center text-sm text-muted">{t.overTimeHint}</p>
				{/if}
			</div>
			<div class="min-w-0 card p-4">
				<h2 class="mb-2 font-semibold">{t.instanceDistribution}</h2>
				<Chart
					option={distOption}
					height={Math.max(200, dist.length * 30)}
					label={t.chartDistLabel}
				/>
			</div>
		</section>
	{/if}
</div>

{#if switcherOpen}
	<AccountSwitcher onclose={() => (switcherOpen = false)} />
{/if}
