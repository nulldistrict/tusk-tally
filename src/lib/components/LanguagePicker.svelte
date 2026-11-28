<script lang="ts">
	import { LOCALES, i18n, type Locale } from '#lib/i18n/i18n.svelte.js';

	let { full = false }: { full?: boolean } = $props();
</script>

<select
	class="input {full ? '' : 'min-h-9 w-auto py-1 text-sm'}"
	aria-label={i18n.t.language}
	value={i18n.locale}
	onchange={(e) => i18n.set(e.currentTarget.value as Locale)}
>
	{#each LOCALES as l (l.id)}
		<option value={l.id}>{l.label}</option>
	{/each}
</select>
