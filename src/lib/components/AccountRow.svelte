<script lang="ts">
	import Avatar from '#lib/components/Avatar.svelte';
	import { profileOnHome } from '#lib/analysis.js';
	import { i18n } from '#lib/i18n/i18n.svelte.js';
	import type { MiniAccount } from '#lib/types.js';

	let {
		account,
		home,
		selectable = false,
		selected = false,
		isProtected = false,
		stat,
		ontoggle
	}: {
		account: MiniAccount;
		home: string;
		/** In selection mode the row toggles selection; an icon opens the profile. */
		selectable?: boolean;
		selected?: boolean;
		/** Protected accounts show a shield and can't be selected. */
		isProtected?: boolean;
		/** Overrides the top-right figure (default: follower count). */
		stat?: string;
		ontoggle?: () => void;
	} = $props();

	const t = $derived(i18n.t);
	const locked = $derived(selectable && isProtected);
</script>

{#snippet shield(cls: string)}
	<svg viewBox="0 0 24 24" class={cls} fill="none" stroke="currentColor" stroke-width="2">
		<path
			d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	</svg>
{/snippet}

{#snippet body()}
	<Avatar src={account.avatar} size="h-11 w-11" />
	<div class="min-w-0 flex-1 text-left">
		<div class="flex items-center gap-1.5">
			<span class="truncate font-medium">{account.displayName}</span>
			{#if account.bot}
				<span class="rounded bg-surface-2 px-1.5 text-[10px] font-semibold text-muted uppercase">
					{t.bot}
				</span>
			{/if}
			{#if account.locked}
				<span class="text-xs text-muted" title={t.lockedAccount}>🔒</span>
			{/if}
			{#if isProtected}
				<span class="text-accent" title={t.protectedBadge}>
					{@render shield('h-3.5 w-3.5')}
					<span class="sr-only">{t.protectedBadge}</span>
				</span>
			{/if}
		</div>
		<div class="truncate text-sm text-muted">@{account.acct}</div>
		{#if account.movedTo}
			<div class="truncate text-xs text-accent">
				{t.movedTo} → @{account.movedTo.acct}
			</div>
		{/if}
	</div>
	<div class="shrink-0 text-right text-xs text-muted">
		<div>{stat ?? t.followersCount(account.followersCount)}</div>
		<div>{i18n.relative(account.lastStatusAt)}</div>
	</div>
{/snippet}

<!-- External profile links: resolve() is only for in-app routes. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->
{#if selectable}
	<div class="flex items-stretch {selected ? 'bg-surface-2' : ''}">
		<button
			type="button"
			role="checkbox"
			aria-checked={selected}
			aria-disabled={locked}
			aria-label="{account.displayName} (@{account.acct})"
			onclick={() => !locked && ontoggle?.()}
			class="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-3 {locked
				? 'cursor-not-allowed opacity-60'
				: selected
					? ''
					: 'active:bg-surface-2 pointer-fine:hover:bg-surface-2'}"
		>
			<span
				class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 {selected
					? 'border-accent bg-accent text-accent-fg'
					: locked
						? 'border-transparent text-accent'
						: 'border-border'}"
				aria-hidden="true"
			>
				{#if selected}
					<svg
						viewBox="0 0 24 24"
						class="h-4 w-4"
						fill="none"
						stroke="currentColor"
						stroke-width="3"
					>
						<path d="M5 12l5 5L20 7" stroke-linecap="round" stroke-linejoin="round" />
					</svg>
				{:else if locked}
					{@render shield('h-5 w-5')}
				{/if}
			</span>
			{@render body()}
		</button>
		<a
			href={profileOnHome(account, home)}
			target="_blank"
			rel="noopener noreferrer"
			class="flex w-12 shrink-0 items-center justify-center text-muted active:bg-surface-2 pointer-fine:hover:bg-surface-2 pointer-fine:hover:text-fg"
			aria-label={t.openProfile(account.acct)}
			title={t.openProfileTitle}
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
				<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" />
			</svg>
		</a>
	</div>
{:else}
	<a
		href={profileOnHome(account, home)}
		target="_blank"
		rel="noopener noreferrer"
		class="flex items-center gap-3 px-3 py-2.5 active:bg-surface-2 pointer-fine:hover:bg-surface-2"
	>
		{@render body()}
	</a>
{/if}
