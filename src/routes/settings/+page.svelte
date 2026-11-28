<script lang="ts">
	import Avatar from '#lib/components/Avatar.svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import InstallCard from '#lib/components/InstallCard.svelte';
	import LanguagePicker from '#lib/components/LanguagePicker.svelte';
	import { db, exportData, importData, requestPersistentStorage } from '#lib/db.js';
	import { saveFile } from '#lib/files.js';
	import { i18n } from '#lib/i18n/i18n.svelte.js';
	import {
		FOLLOW_SCOPE,
		NOTIFICATIONS_SCOPE,
		hasScope,
		scopesWithout,
		startLogin
	} from '#lib/mastodon/oauth.js';
	import { protectedAccounts } from '#lib/state/protected.svelte.js';
	import { scan } from '#lib/state/scan.svelte.js';
	import { session } from '#lib/state/session.svelte.js';
	import { snapshots } from '#lib/state/snapshots.svelte.js';
	import type { Session } from '#lib/types.js';

	const t = $derived(i18n.t);
	const s = $derived(session.current!);
	const canFollow = $derived(hasScope(s, FOLLOW_SCOPE));
	const canNotifications = $derived(hasScope(s, NOTIFICATIONS_SCOPE));
	const permissionList = $derived(
		[t.permProfile, canNotifications ? t.permNotifications : null, canFollow ? t.permFollows : null]
			.filter(Boolean)
			.join(', ')
	);

	let snapshotCount = $state(0);
	let persisted = $state<boolean | null>(null);

	async function keepData() {
		persisted = await requestPersistentStorage();
	}
	let message = $state<string | null>(null);
	let dropping = $state<string | null>(null);
	let fileInput: HTMLInputElement;

	$effect(() => {
		void scan.version;
		void db.snapshots
			.where('sessionId')
			.equals(s.id)
			.count()
			.then((n: number) => (snapshotCount = n));
		void navigator.storage?.persisted?.().then((p) => (persisted = p));
	});

	async function doExport() {
		const data = await exportData(s.id);
		const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
		await saveFile(blob, `tusk-tally-${s.acct}-${new Date().toISOString().slice(0, 10)}.json`);
	}

	async function doImport(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0];
		if (!file) return;
		try {
			const n = await importData(s.id, JSON.parse(await file.text()));
			message = t.imported(n);
			protectedAccounts.invalidate();
			await protectedAccounts.load(s.id);
			scan.version++;
		} catch (err) {
			message = (err as Error).message;
		} finally {
			fileInput.value = '';
		}
	}

	async function clearHistory() {
		if (!confirm(t.confirmClearHistory)) return;
		await db.snapshots.where('sessionId').equals(s.id).delete();
		snapshots.reset();
		scan.version++;
		message = t.historyCleared;
	}

	/** Re-authorize without one scope; the old token is revoked once the new one arrives. */
	async function dropPermission(scope: string) {
		dropping = scope;
		await startLogin(s.instance, scopesWithout(s, scope), '/dashboard');
	}

	async function signOut(target: Session, wipe: boolean) {
		const handle = `@${target.acct}@${target.instance}`;
		if (!confirm(wipe ? t.confirmLogoutWipe : t.confirmRemoveAccount(handle))) return;
		await session.logout(wipe, target);
		snapshots.reset();
		if (!session.current) await goto(resolve('/'), { replace: true });
	}
</script>

<div class="space-y-5 py-2 lg:max-w-3xl">
	<h1 class="text-xl font-semibold">{t.settingsTitle}</h1>

	<!-- Language -->
	<section class="flex items-center gap-3 card p-4">
		<h2 class="flex-1 font-semibold">{t.language}</h2>
		<div class="w-40"><LanguagePicker full /></div>
	</section>

	<!-- Accounts -->
	<section class="overflow-hidden card">
		<h2 class="border-b border-border px-4 py-3 font-semibold">{t.accounts}</h2>
		<ul class="divide-y divide-border">
			{#each session.all as acc (acc.id)}
				{@const active = acc.id === s.id}
				<li class="flex items-center gap-3 px-4 py-2.5">
					<Avatar src={acc.avatar} size="h-10 w-10" />
					<div class="min-w-0 flex-1">
						<p class="truncate font-medium">{acc.displayName}</p>
						<p class="truncate text-sm text-muted">@{acc.acct}@{acc.instance}</p>
					</div>
					{#if active}
						<span class="text-xs font-medium text-accent">{t.currentAccount}</span>
					{:else}
						<button
							class="btn-ghost min-h-9 px-3 text-sm"
							disabled={scan.running}
							onclick={() => session.activate(acc)}
						>
							{t.switchTo}
						</button>
					{/if}
					<button
						class="rounded-lg p-2 text-muted active:bg-surface-2 pointer-fine:hover:text-bad"
						onclick={() => signOut(acc, false)}
						aria-label="{t.removeAccount}: @{acc.acct}@{acc.instance}"
						title={t.removeAccount}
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
							<path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 17l-5-5 5-5M5 12h11" />
						</svg>
					</button>
				</li>
			{/each}
		</ul>
		<div class="border-t border-border p-3">
			<a href={resolve('/?add=1')} class="btn-ghost w-full">+ {t.addAccount}</a>
		</div>
	</section>

	<!-- Current account details -->
	<section class="space-y-3 card p-4">
		<div>
			<p class="font-medium">@{s.acct}@{s.instance}</p>
			<p class="text-sm text-muted">
				{t.permissions}: {permissionList}
			</p>
		</div>
		<div class="text-sm">
			<p>{t.scansOnDevice(snapshotCount)}</p>
			<p>{t.protectedOnDevice(protectedAccounts.accounts.size)}</p>
			{#if persisted === false}
				<p class="mt-1 text-muted">{t.notPersisted}</p>
				<button class="mt-2 btn-ghost" onclick={keepData}>{t.keepData}</button>
			{/if}
		</div>
		{#if canFollow || canNotifications}
			<div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
				{#if canFollow}
					<button
						class="btn-ghost"
						onclick={() => dropPermission(FOLLOW_SCOPE)}
						disabled={dropping !== null}
					>
						{dropping === FOLLOW_SCOPE ? t.redirecting : t.removeFollowPermission}
					</button>
				{/if}
				{#if canNotifications}
					<button
						class="btn-ghost"
						onclick={() => dropPermission(NOTIFICATIONS_SCOPE)}
						disabled={dropping !== null}
					>
						{dropping === NOTIFICATIONS_SCOPE ? t.redirecting : t.removeNotificationsPermission}
					</button>
				{/if}
			</div>
		{/if}
	</section>

	<!-- App / install -->
	<section class="space-y-3 card p-4">
		<h2 class="font-semibold">{t.appSection}</h2>
		<InstallCard variant="card" />
	</section>

	<!-- Backup -->
	<section class="space-y-3 card p-4">
		<h2 class="font-semibold">{t.backup}</h2>
		<p class="text-sm text-muted">{t.backupHint}</p>
		<div class="flex flex-wrap gap-2">
			<button class="btn-ghost" onclick={doExport}>{t.exportJson}</button>
			<button class="btn-ghost" onclick={() => fileInput.click()}>{t.importJson}</button>
			<input
				bind:this={fileInput}
				type="file"
				accept="application/json,.json"
				class="hidden"
				onchange={doImport}
			/>
		</div>
		{#if message}<p class="text-sm" role="status">{message}</p>{/if}
	</section>

	<!-- Data -->
	<section class="space-y-3 card p-4">
		<h2 class="font-semibold">{t.dataSection}</h2>
		<div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
			<button class="btn-ghost" onclick={() => signOut(s, false)}>{t.logoutKeep}</button>
			<button class="btn-ghost text-bad" onclick={clearHistory}>{t.clearHistory}</button>
			<button class="btn-ghost text-bad" onclick={() => signOut(s, true)}>{t.logoutWipe}</button>
		</div>
		<p class="text-xs text-muted">{t.revokeNote}</p>
	</section>

	<p class="text-center text-sm">
		<a href={resolve('/privacy')} class="text-muted underline underline-offset-2">{t.privacy}</a>
	</p>
</div>
