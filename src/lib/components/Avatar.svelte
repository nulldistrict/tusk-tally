<script lang="ts">
	/** Avatar with a neutral placeholder when the image is missing or fails (e.g. offline). */
	let { src, size = 'h-11 w-11' }: { src: string; size?: string } = $props();
	let failed = $state(false);

	$effect(() => {
		void src;
		failed = false;
	});
</script>

{#if src && !failed}
	<img
		{src}
		alt=""
		loading="lazy"
		decoding="async"
		referrerpolicy="no-referrer"
		class="{size} shrink-0 rounded-full bg-surface-2 object-cover"
		onerror={() => (failed = true)}
	/>
{:else}
	<span
		class="{size} flex shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted"
	>
		<svg viewBox="0 0 24 24" class="h-1/2 w-1/2" fill="currentColor" aria-hidden="true">
			<path d="M12 12a4 4 0 100-8 4 4 0 000 8zm0 2c-4 0-7 2-7 4.5V20h14v-1.5C19 16 16 14 12 14z" />
		</svg>
	</span>
{/if}
