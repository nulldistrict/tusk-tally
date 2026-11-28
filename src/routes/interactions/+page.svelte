<script lang="ts">
	import { resolve } from '$app/paths';
	import AccountRow from '#lib/components/AccountRow.svelte';
	import Chart from '#lib/components/Chart.svelte';
	import { i18n } from '#lib/i18n/i18n.svelte.js';
	import { NOTIFICATIONS_SCOPE, hasScope, scopesWith, startLogin } from '#lib/mastodon/oauth.js';
	import { app } from '#lib/state/app.svelte.js';
	import { interactions } from '#lib/state/interactions.svelte.js';
	import { scan } from '#lib/state/scan.svelte.js';
	import { session } from '#lib/state/session.svelte.js';
	import { snapshots } from '#lib/state/snapshots.svelte.js';

	const PERIODS = [30, 90, 365];
	const t = $derived(i18n.t);
	const s = $derived(session.current!);

	$effect(() => {
		if (!session.current) return;
		void snapshots.load(session.current.id, scan.version);
		void interactions.load(session.current.id);
	});

	const canRead = $derived(hasScope(s, NOTIFICATIONS_SCOPE));
	const report = $derived(interactions.report);
	let days = $state(90);
	let granting = $state(false);
	let showAllTop = $state(false);
	let showAllSilent = $state(false);

	// Default the period picker to the last analyzed period.
	let syncedReport: number | null = null;
	$effect(() => {
		if (report && syncedReport !== report.takenAt) {
			syncedReport = report.takenAt;
			days = report.days;
		}
	});

	async function grant() {
		granting = true;
		await startLogin(s.instance, scopesWith(s, NOTIFICATIONS_SCOPE), '/interactions');
	}

	const shortDate = $derived(new Intl.DateTimeFormat(i18n.tag, { month: 'short', day: 'numeric' }));
	const longDate = $derived(new Intl.DateTimeFormat(i18n.tag, { dateStyle: 'medium' }));

	// ---- Relations from the latest scan (colors in the network, silent followers) ----
	const followerIds = $derived(new Set(snapshots.latest?.followers.map((a) => a.id) ?? []));
	const followingIds = $derived(new Set(snapshots.latest?.following.map((a) => a.id) ?? []));

	type Rel = 'mutual' | 'follower' | 'following' | 'none';
	function relationOf(id: string): Rel {
		const f = followerIds.has(id);
		const g = followingIds.has(id);
		return f && g ? 'mutual' : f ? 'follower' : g ? 'following' : 'none';
	}

	const silent = $derived.by(() => {
		if (!report || !snapshots.latest) return [];
		const active = new Set(report.interactors.map((x) => x.account.id));
		return snapshots.latest.followers.filter((a) => !active.has(a.id));
	});

	// ---- Charts ----
	const COLORS = { favourite: '#e0a33a', reblog: '#2fb39a', mention: '#8a8bff' };

	const dailyOption = $derived(
		report
			? {
					grid: { left: 8, right: 8, top: 32, bottom: 8, containLabel: true },
					tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
					legend: { top: 0, data: [t.kpiFavourites, t.kpiBoosts, t.kpiMentions] },
					xAxis: {
						type: 'category',
						data: report.daily.map((d) => shortDate.format(new Date(`${d.date}T12:00:00`))),
						axisLabel: { hideOverlap: true }
					},
					yAxis: { type: 'value', minInterval: 1 },
					series: (
						[
							['favourite', t.kpiFavourites],
							['reblog', t.kpiBoosts],
							['mention', t.kpiMentions]
						] as const
					).map(([key, name]) => ({
						name,
						type: 'bar',
						stack: 'all',
						barMaxWidth: 14,
						itemStyle: { color: COLORS[key] },
						data: report.daily.map((d) => d[key])
					}))
				}
			: null
	);

	const relStyle = $derived<Record<Rel | 'you', { name: string; color: string }>>({
		you: { name: t.you, color: 'var(--accent)' },
		mutual: { name: t.relMutual, color: '#2fb39a' },
		follower: { name: t.relFollower, color: '#e0a33a' },
		following: { name: t.relFollowing, color: '#d2577f' },
		none: { name: t.relNone, color: '#8b8ca6' }
	});

	const networkOption = $derived.by(() => {
		if (!report || report.interactors.length === 0) return null;
		const css = getComputedStyle(document.documentElement);
		const accent = css.getPropertyValue('--accent').trim();
		const fg = css.getPropertyValue('--fg').trim();
		const order: (Rel | 'you')[] = ['you', 'mutual', 'follower', 'following', 'none'];
		const categories = order.map((k) => ({
			name: relStyle[k].name,
			itemStyle: { color: k === 'you' ? accent : relStyle[k].color }
		}));
		const top = report.interactors.slice(0, 40);
		const max = top[0].total;
		const nodes = [
			{
				id: 'me',
				name: t.you,
				value: report.interactors.reduce((sum, x) => sum + x.total, 0),
				symbolSize: 48,
				category: 0,
				label: { show: true, fontWeight: 'bold' }
			},
			...top.map((x, i) => ({
				id: x.account.id,
				name: `@${x.account.acct}`,
				value: x.total,
				symbolSize: 10 + 30 * Math.sqrt(x.total / max),
				category: order.indexOf(relationOf(x.account.id)),
				label: { show: i < 8 }
			}))
		];
		const links = top.map((x) => ({
			source: 'me',
			target: x.account.id,
			lineStyle: { width: 0.5 + 3.5 * (x.total / max), opacity: 0.45 }
		}));
		return {
			tooltip: {
				formatter: (p: { dataType?: string; name?: string; value?: number }) =>
					p.dataType === 'node'
						? `${(p.name ?? '').replace(/</g, '&lt;')}<br/>${t.interactionsCount(p.value ?? 0)}`
						: ''
			},
			legend: { bottom: 0, data: categories.slice(1).map((c) => c.name) },
			series: [
				{
					type: 'graph',
					layout: 'force',
					// Keep the layout compact and clear of the legend at the bottom.
					top: 16,
					bottom: 48,
					left: 16,
					right: 56,
					force: { repulsion: 90, edgeLength: [30, 100], gravity: 0.3 },
					roam: false,
					draggable: true,
					categories,
					data: nodes,
					links,
					label: {
						position: 'right',
						fontSize: 11,
						color: fg,
						textBorderWidth: 0,
						// Short labels: the username only; the full handle is in the tooltip.
						formatter: (p: { name: string }) => p.name.split('@')[1] ?? p.name
					},
					labelLayout: { hideOverlap: true },
					lineStyle: { color: 'source', curveness: 0.12 },
					emphasis: { focus: 'adjacency' }
				}
			]
		};
	});

	const kpis = $derived(
		report
			? [
					{
						label: t.kpiInteractions,
						value: report.totals.favourite + report.totals.reblog + report.totals.mention
					},
					{ label: t.kpiPeople, value: report.interactors.length },
					{ label: t.kpiFavourites, value: report.totals.favourite },
					{ label: t.kpiBoosts, value: report.totals.reblog },
					{ label: t.kpiMentions, value: report.totals.mention }
				]
			: []
	);
</script>

<div class="space-y-5 py-2">
	<div>
		<h1 class="text-xl font-semibold">{t.interactionsTitle}</h1>
		<p class="text-sm text-muted">{t.interactionsLead}</p>
	</div>

	{#if !canRead}
		<section class="space-y-3 card p-4">
			<h2 class="font-semibold">{t.notifPermTitle}</h2>
			<p class="text-sm text-muted">{t.notifPermBody}</p>
			<button class="btn-primary" onclick={grant} disabled={granting || !app.online}>
				{granting ? t.redirecting : t.grantAccess}
			</button>
		</section>
	{:else}
		<!-- Period + analyze -->
		<section class="space-y-3 card p-4">
			{#if interactions.running && interactions.progress}
				<div class="flex items-center gap-3">
					<div
						class="h-6 w-6 shrink-0 animate-spin rounded-full border-4 border-surface-2 border-t-accent"
					></div>
					<div class="min-w-0 flex-1 text-sm">
						<p class="font-medium">{t.analyzing}</p>
						<p class="text-muted">
							{t.analyzingProgress(
								interactions.progress.fetched,
								interactions.progress.oldest
									? longDate.format(new Date(interactions.progress.oldest))
									: '…'
							)}
						</p>
					</div>
				</div>
				{#if interactions.progress.waitingMs > 0}
					<p class="text-sm text-muted">
						{t.rateLimitWait(Math.ceil(interactions.progress.waitingMs / 1000))}
					</p>
				{/if}
				<button class="btn-ghost w-full" onclick={() => interactions.cancel()}>{t.cancel}</button>
			{:else}
				<div class="flex items-end gap-2">
					<label class="min-w-0 flex-1 space-y-1 text-sm">
						<span class="text-muted">{t.period}</span>
						<select class="input" bind:value={days}>
							{#each PERIODS as p (p)}
								<option value={p}>{t.periodDays(p)}</option>
							{/each}
						</select>
					</label>
					<button
						class="btn-primary"
						disabled={!app.online}
						onclick={() => interactions.run(s, days)}
					>
						{report ? t.analyzeAgain : t.analyze}
					</button>
				</div>
				<p class="text-xs text-muted">
					{#if !app.online}
						{t.offlineAnalyze}
					{:else if report}
						{t.lastAnalysis(i18n.dateTime(report.takenAt), report.days)}
					{:else}
						{t.noAnalysisYet}
					{/if}
				</p>
			{/if}
			{#if interactions.error}
				<p class="text-sm text-bad" role="alert">{interactions.error}</p>
			{/if}
		</section>
	{/if}

	{#if report}
		{#if report.truncated && report.oldestSeen}
			<p class="rounded-xl bg-surface-2 p-3 text-sm">
				{t.truncatedNote(longDate.format(new Date(report.oldestSeen)))}
			</p>
		{/if}

		<section class="grid grid-cols-2 gap-3 md:grid-cols-5">
			{#each kpis as k, i (k.label)}
				<div class="card p-4 {i === 0 ? 'col-span-2 md:col-span-1' : ''}">
					<p class="text-sm text-muted">{k.label}</p>
					<p class="mt-1 text-2xl font-semibold tabular-nums">{i18n.num(k.value)}</p>
				</div>
			{/each}
		</section>

		{#if report.interactors.length === 0}
			<p class="card p-6 text-center text-sm text-muted">{t.noInteractions}</p>
		{:else}
			<div class="grid gap-5 xl:grid-cols-2">
				<section class="min-w-0 card p-4">
					<h2 class="mb-2 font-semibold">{t.dailyTitle}</h2>
					{#if dailyOption}
						<Chart option={dailyOption} label={t.chartDailyLabel} />
					{/if}
				</section>

				<section class="min-w-0 card p-4">
					<h2 class="font-semibold">{t.networkTitle}</h2>
					<p class="mb-2 text-xs text-muted">{t.networkHint}</p>
					{#if networkOption}
						<Chart option={networkOption} height={380} label={t.chartNetworkLabel} />
					{/if}
				</section>
			</div>

			<section class="overflow-hidden card">
				<h2 class="border-b border-border px-4 py-3 font-semibold">{t.topInteractors}</h2>
				<div class="divide-y divide-border">
					{#each report.interactors.slice(0, showAllTop ? 200 : 10) as x (x.account.id)}
						<AccountRow account={x.account} home={s.instance} stat={t.interactionsCount(x.total)} />
					{/each}
				</div>
				{#if !showAllTop && report.interactors.length > 10}
					<div class="border-t border-border p-3">
						<button class="btn-ghost w-full" onclick={() => (showAllTop = true)}>
							{t.showAll}
						</button>
					</div>
				{/if}
			</section>
		{/if}

		<section class="overflow-hidden card">
			<div class="border-b border-border px-4 py-3">
				<h2 class="font-semibold">
					{t.silentTitle}
					{#if snapshots.latest}<span class="text-muted">({i18n.num(silent.length)})</span>{/if}
				</h2>
				<p class="text-xs text-muted">{t.silentHint(report.days)}</p>
			</div>
			{#if !snapshots.latest}
				<p class="p-4 text-sm text-muted">
					{t.silentNeedScan}
					<a href={resolve('/dashboard')} class="text-accent">{t.goToOverview}</a>
				</p>
			{:else}
				<div class="divide-y divide-border">
					{#each silent.slice(0, showAllSilent ? 500 : 5) as a (a.id)}
						<AccountRow account={a} home={s.instance} />
					{/each}
				</div>
				{#if !showAllSilent && silent.length > 5}
					<div class="border-t border-border p-3">
						<button class="btn-ghost w-full" onclick={() => (showAllSilent = true)}>
							{t.showAll}
						</button>
					</div>
				{/if}
			{/if}
		</section>

		<p class="text-xs text-muted">{t.filteredNote}</p>
	{/if}
</div>
