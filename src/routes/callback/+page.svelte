<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { i18n } from '#lib/i18n/i18n.svelte.js';
	import { completeLogin } from '#lib/mastodon/oauth.js';
	import { session } from '#lib/state/session.svelte.js';

	const t = $derived(i18n.t);
	let error = $state<string | null>(null);

	onMount(async () => {
		const params = new URLSearchParams(location.search);
		try {
			const { session: s, returnTo } = await completeLogin(params);
			await session.activate(s);
			// Only go back to known in-app pages.
			const target = returnTo.startsWith('/lists')
				? resolve(`/lists?${new URL(returnTo, location.origin).searchParams.toString()}`)
				: returnTo === '/interactions'
					? resolve('/interactions')
					: resolve('/dashboard');
			await goto(target, { replace: true });
		} catch (e) {
			error = (e as Error).message;
		}
	});
</script>

<section
	class="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center gap-4 text-center"
>
	{#if error}
		<p class="text-lg font-semibold">{t.signInFailed}</p>
		<p class="text-muted">{error}</p>
		<a href={resolve('/')} class="btn-primary">{t.tryAgain}</a>
	{:else}
		<div
			class="h-10 w-10 animate-spin rounded-full border-4 border-surface-2 border-t-accent"
		></div>
		<p class="text-muted">{t.signingIn}</p>
	{/if}
</section>
