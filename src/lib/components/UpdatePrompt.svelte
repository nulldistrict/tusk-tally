<script lang="ts">
	import { onMount } from 'svelte';
	import { i18n } from '#lib/i18n/i18n.svelte.js';

	let needRefresh = $state(false);
	let offlineReady = $state(false);
	let update: (() => Promise<void>) | null = null;
	const t = $derived(i18n.t);

	onMount(() => {
		const unsubs: (() => void)[] = [];
		void import('virtual:pwa-register/svelte').then(({ useRegisterSW }) => {
			const sw = useRegisterSW({
				onRegisterError: (e: unknown) => console.warn('Service worker registration failed', e)
			});
			update = sw.updateServiceWorker;
			unsubs.push(sw.needRefresh.subscribe((v) => (needRefresh = v)));
			unsubs.push(sw.offlineReady.subscribe((v) => (offlineReady = v)));
		});
		return () => unsubs.forEach((u) => u());
	});

	$effect(() => {
		if (offlineReady) {
			const timer = setTimeout(() => (offlineReady = false), 4000);
			return () => clearTimeout(timer);
		}
	});
</script>

{#if needRefresh || offlineReady}
	<div
		role="status"
		class="fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-border bg-surface p-3 shadow-lg lg:bottom-6"
	>
		<p class="flex-1 text-sm">{needRefresh ? t.updateReady : t.offlineReady}</p>
		{#if needRefresh}
			<button class="btn-primary min-h-9 text-sm" onclick={() => update?.()}>{t.update}</button>
			<button class="btn-ghost min-h-9 text-sm" onclick={() => (needRefresh = false)}>
				{t.later}
			</button>
		{/if}
	</div>
{/if}
