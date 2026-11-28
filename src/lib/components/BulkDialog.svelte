<script lang="ts">
	import Sheet from '#lib/components/Sheet.svelte';
	import { i18n } from '#lib/i18n/i18n.svelte.js';
	import { FOLLOW_SCOPE, hasScope } from '#lib/mastodon/oauth.js';
	import { bulk, type DialogMode } from '#lib/state/bulk.svelte.js';
	import type { MiniAccount, Session } from '#lib/types.js';

	let {
		session,
		accounts,
		mode,
		onclose,
		ondone,
		onpermission
	}: {
		session: Session;
		/** Selected accounts */
		accounts: MiniAccount[];
		/** unfollow, follow (back), or migrate (follow the new account, then unfollow the old one) */
		mode: DialogMode;
		onclose: () => void;
		/** Finished: clear the selection */
		ondone: () => void;
		/** Starts re-authorization to get follow permission */
		onpermission: () => Promise<void>;
	} = $props();

	const t = $derived(i18n.t);
	let started = $state(false);
	let redirecting = $state(false);

	const canWrite = $derived(hasScope(session, FOLLOW_SCOPE));
	const phase = $derived(
		bulk.running ? 'running' : started ? 'result' : canWrite ? 'confirm' : 'permission'
	);
	const pct = $derived(bulk.total ? Math.round((bulk.done / bulk.total) * 100) : 0);
	// ~0.35 s gap + request time per account (migration = 2 requests); excludes rate-limit waits.
	const etaMin = $derived(
		Math.max(1, Math.ceil((accounts.length * (mode === 'migrate' ? 1 : 0.6)) / 60))
	);

	const titles = $derived({
		unfollow: t.confirmUnfollowTitle(accounts.length),
		migrate: t.confirmMigrateTitle(accounts.length),
		follow: t.confirmFollowTitle(accounts.length)
	});
	const notes = $derived({
		unfollow: t.confirmUndoNote,
		migrate: t.confirmMigrateNote,
		follow: t.confirmFollowNote
	});
	const running = $derived({
		unfollow: t.runUnfollow,
		follow: t.runFollow,
		refollow: t.runRefollow,
		migrate: t.runMigrate
	});
	const finished = $derived({
		unfollow: t.doneUnfollow,
		follow: t.doneFollow,
		refollow: t.doneRefollow,
		migrate: t.doneMigrate
	});
	const resultLine = $derived(
		{
			unfollow: t.resUnfollowed,
			follow: t.resFollowed,
			refollow: t.resRefollowed,
			migrate: t.resMigrated
		}[bulk.mode](bulk.succeeded)
	);

	async function confirm() {
		started = true;
		await bulk.run(session, accounts, mode);
		ondone();
	}

	async function grant() {
		redirecting = true;
		await onpermission();
	}
</script>

<Sheet labelledby="bulk-title" {onclose} dismissable={!bulk.running && !redirecting}>
	{#if phase === 'permission'}
		<h2 id="bulk-title" class="text-lg font-semibold">{t.permTitle}</h2>
		<p class="text-sm text-muted">{t.permBody}</p>
		<p class="text-sm text-muted">{t.permBody2}</p>
		<div class="flex gap-2 lg:justify-end">
			<button class="btn-ghost flex-1 lg:flex-none" onclick={onclose} disabled={redirecting}>
				{t.cancel}
			</button>
			<button class="btn-primary flex-1 lg:flex-none" onclick={grant} disabled={redirecting}>
				{redirecting ? t.redirecting : t.grant}
			</button>
		</div>
	{:else if phase === 'confirm'}
		<h2 id="bulk-title" class="text-lg font-semibold">{titles[mode]}</h2>
		<ul class="space-y-1 text-sm">
			{#each accounts.slice(0, 5) as a (a.id)}
				<li class="truncate">
					<span class="font-medium">{a.displayName}</span>
					<span class="text-muted">@{a.acct}</span>
					{#if mode === 'migrate' && a.movedTo}
						<span class="text-accent">→ @{a.movedTo.acct}</span>
					{/if}
				</li>
			{/each}
			{#if accounts.length > 5}
				<li class="text-muted">{t.andMore(accounts.length - 5)}</li>
			{/if}
		</ul>
		<div class="space-y-1 rounded-xl bg-surface-2 p-3 text-sm text-muted">
			<p>{t.confirmReal}</p>
			<p>{notes[mode]}</p>
			{#if accounts.length > 30}
				<p>{t.eta(etaMin)}</p>
			{/if}
		</div>
		<div class="flex gap-2 lg:justify-end">
			<button class="btn-ghost flex-1 lg:flex-none" onclick={onclose}>{t.cancel}</button>
			{#if mode === 'unfollow'}
				<button class="btn-danger flex-1 lg:flex-none" onclick={confirm}>
					{t.actionUnfollow}
				</button>
			{:else}
				<button class="btn-primary flex-1 lg:flex-none" onclick={confirm}>
					{mode === 'migrate' ? t.actionMigrate : t.actionFollowBack}
				</button>
			{/if}
		</div>
	{:else if phase === 'running'}
		<h2 id="bulk-title" class="text-lg font-semibold">{running[bulk.mode]}</h2>
		<div class="flex justify-between text-sm">
			<span class="text-muted">{t.progress}</span>
			<span class="tabular-nums">{i18n.num(bulk.done)} / {i18n.num(bulk.total)}</span>
		</div>
		<div class="h-2 overflow-hidden rounded-full bg-surface-2">
			<div class="h-full rounded-full bg-accent transition-[width]" style="width: {pct}%"></div>
		</div>
		{#if bulk.waitingMs > 0}
			<p class="text-sm text-muted">{t.rateLimitWait(Math.ceil(bulk.waitingMs / 1000))}</p>
		{/if}
		<button class="btn-ghost w-full" onclick={() => bulk.cancel()}>{t.stop}</button>
	{:else}
		<h2 id="bulk-title" class="text-lg font-semibold">{finished[bulk.mode]}</h2>
		<ul class="space-y-1 text-sm">
			<li>✅ {resultLine}</li>
			{#if bulk.requested}
				<li>⏳ {t.resRequested(bulk.requested)}</li>
			{/if}
			{#if bulk.failed.length}
				<li class="text-bad">⚠️ {t.resFailed(bulk.failed.length)}</li>
			{/if}
			{#if bulk.cancelled}
				<li class="text-muted">{t.resStopped(bulk.total - bulk.done)}</li>
			{/if}
			{#if bulk.error}
				<li class="text-bad" role="alert">{bulk.error}</li>
			{/if}
		</ul>
		<div class="flex gap-2 lg:justify-end">
			{#if bulk.mode === 'unfollow' && bulk.canUndo(session.id)}
				<button class="btn-ghost flex-1 lg:flex-none" onclick={() => bulk.undo(session)}>
					{t.undo}
				</button>
			{/if}
			<button class="btn-primary flex-1 lg:flex-none" onclick={onclose}>{t.done}</button>
		</div>
	{/if}
</Sheet>
