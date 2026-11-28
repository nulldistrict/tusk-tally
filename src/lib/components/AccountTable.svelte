<script lang="ts">
	import Avatar from '#lib/components/Avatar.svelte';
	import { postsPerDay, profileOnHome } from '#lib/analysis.js';
	import { i18n } from '#lib/i18n/i18n.svelte.js';
	import type { MiniAccount, SortKey } from '#lib/types.js';

	/** Desktop list view: sortable columns, checkboxes, hover rows, shift-click ranges. */
	let {
		accounts,
		home,
		selectable,
		isSelected,
		isLocked,
		isProtected,
		ontoggle,
		allState,
		ontoggleall,
		sort,
		onsort
	}: {
		accounts: MiniAccount[];
		home: string;
		selectable: boolean;
		isSelected: (id: string) => boolean;
		/** Protected accounts can't be selected for this list's actions */
		isLocked: (a: MiniAccount) => boolean;
		isProtected: (id: string) => boolean;
		ontoggle: (id: string, range: boolean) => void;
		allState: 'none' | 'some' | 'all';
		ontoggleall: () => void;
		sort: SortKey;
		onsort: (key: SortKey) => void;
	} = $props();

	const t = $derived(i18n.t);

	const columns = $derived<{ key: SortKey; label: string; align: string }[]>([
		{ key: 'name', label: t.colAccount, align: 'text-left' },
		{ key: 'followers', label: t.colFollowers, align: 'text-right' },
		{ key: 'rate', label: t.colRate, align: 'text-right' },
		{ key: 'activity', label: t.colLastPost, align: 'text-right' }
	]);

	let headerBox = $state<HTMLInputElement>();
	$effect(() => {
		if (headerBox) headerBox.indeterminate = allState === 'some';
	});

	function rowClick(e: MouseEvent, a: MiniAccount) {
		// Clicks on links/checkboxes handle themselves.
		if ((e.target as HTMLElement).closest('a, input')) return;
		if (selectable && !isLocked(a)) ontoggle(a.id, e.shiftKey);
	}
</script>

<!-- External profile links: resolve() is only for in-app routes. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->
<table class="w-full table-fixed text-sm">
	<colgroup>
		{#if selectable}<col class="w-11" />{/if}
		<col />
		<col class="w-28" />
		<col class="w-28" />
		<col class="w-36" />
		<col class="w-12" />
	</colgroup>
	<thead class="border-b border-border text-xs text-muted">
		<tr>
			{#if selectable}
				<th class="py-2.5 pl-4">
					<input
						bind:this={headerBox}
						type="checkbox"
						class="h-4 w-4 cursor-pointer rounded border-muted/70 bg-surface text-accent"
						checked={allState === 'all'}
						onchange={ontoggleall}
						aria-label={t.selectAllInList}
					/>
				</th>
			{/if}
			{#each columns as col (col.key)}
				<th
					class="px-3 py-2.5 font-medium {col.align}"
					aria-sort={sort === col.key ? 'descending' : undefined}
				>
					<button
						class="inline-flex items-center gap-1 rounded hover:text-fg {sort === col.key
							? 'text-fg'
							: ''}"
						onclick={() => onsort(col.key)}
					>
						{col.label}
						<span class="w-3 text-[10px]" aria-hidden="true">{sort === col.key ? '▼' : ''}</span>
					</button>
				</th>
			{/each}
			<th><span class="sr-only">{t.openProfileTitle}</span></th>
		</tr>
	</thead>
	<tbody class="divide-y divide-border">
		{#each accounts as a (a.id)}
			{@const locked = isLocked(a)}
			{@const checked = isSelected(a.id)}
			<tr
				class="group {checked ? 'bg-surface-2' : 'hover:bg-surface-2/60'} {selectable && !locked
					? 'cursor-pointer'
					: ''}"
				onclick={(e) => rowClick(e, a)}
			>
				{#if selectable}
					<td class="py-2 pl-4">
						{#if locked}
							<span class="text-accent" title={t.protectedBadge}>
								<svg
									viewBox="0 0 24 24"
									class="h-4 w-4"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
								>
									<path
										d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"
										stroke-linejoin="round"
									/>
								</svg>
								<span class="sr-only">{t.protectedBadge}</span>
							</span>
						{:else}
							<input
								type="checkbox"
								class="h-4 w-4 cursor-pointer rounded border-muted/70 bg-surface text-accent"
								{checked}
								onclick={(e) => ontoggle(a.id, e.shiftKey)}
								aria-label={t.selectRow(a.acct)}
							/>
						{/if}
					</td>
				{/if}
				<td class="px-3 py-2">
					<div class="flex min-w-0 items-center gap-3">
						<Avatar src={a.avatar} size="h-9 w-9" />
						<div class="min-w-0">
							<div class="flex items-center gap-1.5">
								<span class="truncate font-medium">{a.displayName}</span>
								{#if a.bot}
									<span
										class="rounded bg-surface-2 px-1.5 text-[10px] font-semibold text-muted uppercase"
									>
										{t.bot}
									</span>
								{/if}
								{#if a.locked}<span class="text-xs" title={t.lockedAccount}>🔒</span>{/if}
								{#if isProtected(a.id) && !(selectable && locked)}
									<span class="text-xs text-accent" title={t.protectedBadge}>
										🛡<span class="sr-only">{t.protectedBadge}</span>
									</span>
								{/if}
							</div>
							<div class="truncate text-xs text-muted">
								@{a.acct}
								{#if a.movedTo}
									<span class="text-accent">· {t.movedTo} → @{a.movedTo.acct}</span>
								{/if}
							</div>
						</div>
					</div>
				</td>
				<td class="px-3 py-2 text-right tabular-nums">{i18n.num(a.followersCount)}</td>
				<td class="px-3 py-2 text-right tabular-nums">
					{postsPerDay(a) > 0 ? t.perDay(postsPerDay(a)) : '—'}
				</td>
				<td class="px-3 py-2 text-right text-muted">{i18n.relative(a.lastStatusAt)}</td>
				<td class="py-2 pr-3 text-right">
					<a
						href={profileOnHome(a, home)}
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex rounded-md p-1.5 text-muted opacity-60 group-hover:opacity-100 hover:bg-surface hover:text-fg"
						aria-label={t.openProfile(a.acct)}
						title={t.openProfileTitle}
					>
						<svg
							viewBox="0 0 24 24"
							class="h-4 w-4"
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
				</td>
			</tr>
		{/each}
	</tbody>
</table>
