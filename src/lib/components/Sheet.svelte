<script lang="ts">
	import type { Snippet } from 'svelte';
	import { i18n } from '#lib/i18n/i18n.svelte.js';

	/** Bottom sheet on phones, centered dialog on larger screens. */
	let {
		labelledby,
		onclose,
		dismissable = true,
		children
	}: {
		labelledby: string;
		onclose: () => void;
		/** false while something is running and closing would be unsafe */
		dismissable?: boolean;
		children: Snippet;
	} = $props();

	function close() {
		if (dismissable) onclose();
	}
</script>

<svelte:window onkeydown={(e: KeyboardEvent) => e.key === 'Escape' && close()} />

<div class="fixed inset-0 z-40 flex items-end justify-center md:items-center" role="presentation">
	<button
		type="button"
		class="sheet-backdrop absolute inset-0 bg-black/50"
		aria-label={i18n.t.close}
		tabindex="-1"
		onclick={close}
	></button>
	<div
		role="dialog"
		aria-modal="true"
		aria-labelledby={labelledby}
		class="sheet-panel relative max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-3xl border border-border bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:rounded-3xl md:pb-5"
	>
		<div
			class="mx-auto -mt-2 mb-1 h-1 w-10 rounded-full bg-border md:hidden"
			aria-hidden="true"
		></div>
		{@render children()}
	</div>
</div>

<style>
	.sheet-backdrop {
		animation: fade 160ms ease-out;
	}
	.sheet-panel {
		animation: rise 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	@keyframes rise {
		from {
			transform: translateY(24px);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sheet-backdrop,
		.sheet-panel {
			animation: none;
		}
	}
</style>
