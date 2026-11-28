<script lang="ts">
	import Avatar from '#lib/components/Avatar.svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Sheet from '#lib/components/Sheet.svelte';
	import { i18n } from '#lib/i18n/i18n.svelte.js';
	import { scan } from '#lib/state/scan.svelte.js';
	import { session } from '#lib/state/session.svelte.js';
	import type { Session } from '#lib/types.js';

	let { onclose }: { onclose: () => void } = $props();
	const t = $derived(i18n.t);

	async function pick(s: Session) {
		if (s.id !== session.current?.id) await session.activate(s);
		onclose();
	}

	async function add() {
		onclose();
		await goto(resolve('/?add=1'));
	}
</script>

<Sheet labelledby="switcher-title" {onclose}>
	<h2 id="switcher-title" class="text-lg font-semibold">{t.switchAccount}</h2>
	<ul class="-mx-2 space-y-1">
		{#each session.all as s (s.id)}
			{@const active = s.id === session.current?.id}
			<li>
				<button
					class="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left {active
						? 'bg-surface-2'
						: 'active:bg-surface-2 pointer-fine:hover:bg-surface-2'}"
					disabled={scan.running && !active}
					onclick={() => pick(s)}
				>
					<Avatar src={s.avatar} size="h-10 w-10" />
					<span class="min-w-0 flex-1">
						<span class="block truncate font-medium">{s.displayName}</span>
						<span class="block truncate text-sm text-muted">@{s.acct}@{s.instance}</span>
					</span>
					{#if active}
						<span class="text-xs font-medium text-accent">{t.currentAccount}</span>
					{/if}
				</button>
			</li>
		{/each}
	</ul>
	<button class="btn-ghost w-full" onclick={add}>+ {t.addAccount}</button>
</Sheet>
