<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import LanguagePicker from '#lib/components/LanguagePicker.svelte';
	import { i18n } from '#lib/i18n/i18n.svelte.js';
	import { startLogin } from '#lib/mastodon/oauth.js';
	import { session } from '#lib/state/session.svelte.js';

	const t = $derived(i18n.t);
	/** `/?add=1`: signed in already, adding another account */
	const adding = $derived(page.url.searchParams.has('add') && session.current !== null);

	let instance = $state('');
	let busy = $state(false);
	let error = $state<string | null>(null);

	$effect(() => {
		if (session.current && !page.url.searchParams.has('add')) {
			void goto(resolve('/dashboard'), { replace: true });
		}
	});

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		error = null;
		try {
			await startLogin(instance);
		} catch (err) {
			error = err instanceof TypeError ? t.errUnreachable : (err as Error).message;
			busy = false;
		}
	}
</script>

<section class="mx-auto flex min-h-[85dvh] max-w-md flex-col justify-center gap-8 py-10">
	<div class="flex items-center justify-between">
		{#if adding}
			<a href={resolve('/dashboard')} class="text-sm text-muted">← {t.back}</a>
		{:else}
			<img src="/icons/icon-192.png" alt="" class="h-14 w-14 rounded-2xl" />
		{/if}
		<LanguagePicker />
	</div>

	<div class="space-y-3">
		<h1 class="text-3xl font-bold tracking-tight">
			{adding ? t.addAccountTitle : t.landingTitle}
		</h1>
		<p class="text-muted">{adding ? t.addAccountLead : t.landingLead}</p>
	</div>

	<form class="space-y-3 card p-4" onsubmit={submit}>
		<label for="instance" class="block text-sm font-medium">{t.instanceLabel}</label>
		<input
			id="instance"
			class="input"
			type="text"
			inputmode="url"
			autocomplete="url"
			autocapitalize="none"
			spellcheck="false"
			placeholder={t.instancePlaceholder}
			bind:value={instance}
			required
		/>
		{#if error}
			<p class="text-sm text-bad" role="alert">{error}</p>
		{/if}
		<button class="btn-primary w-full" disabled={busy || !instance.trim()}>
			{busy ? t.redirecting : t.signIn}
		</button>
	</form>

	{#if !adding}
		<ul class="space-y-2 text-sm text-muted">
			<li>🔒 {t.featureReadOnly}</li>
			<li>📱 {t.featureLocal}</li>
			<li>⚡ {t.featureInstall}</li>
			<li>
				<a href={resolve('/privacy')} class="underline underline-offset-2">{t.privacyDetails}</a>
			</li>
		</ul>
	{/if}
</section>
