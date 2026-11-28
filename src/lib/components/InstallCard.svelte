<script lang="ts">
	import { i18n } from '#lib/i18n/i18n.svelte.js';
	import { app } from '#lib/state/app.svelte.js';

	/**
	 * `banner`: dismissible promo on the overview (only when installable).
	 * `card`: always-present section in Settings explaining install status.
	 */
	let { variant }: { variant: 'banner' | 'card' } = $props();
	const t = $derived(i18n.t);
	let showIosHint = $state(false);

	async function install() {
		if (app.installEvent) await app.install();
		else showIosHint = true;
	}
</script>

{#if variant === 'banner'}
	{#if app.installable && !app.bannerDismissed}
		<section class="flex items-start gap-3 card p-4">
			<img src="/icons/icon-192.png" alt="" class="h-11 w-11 shrink-0 rounded-xl" />
			<div class="min-w-0 flex-1 space-y-2">
				<div>
					<p class="font-semibold">{t.installBannerTitle}</p>
					<p class="text-sm text-muted">{t.installBannerBody}</p>
				</div>
				{#if showIosHint}
					<p class="rounded-lg bg-surface-2 p-2 text-sm">{t.iosInstall}</p>
				{/if}
				<div class="flex gap-2">
					<button class="btn-primary min-h-9 text-sm" onclick={install}>{t.install}</button>
					<button class="btn-ghost min-h-9 text-sm" onclick={() => app.dismissBanner()}>
						{t.notNow}
					</button>
				</div>
			</div>
		</section>
	{/if}
{:else}
	<div class="space-y-2">
		{#if app.standalone}
			<p class="text-sm text-muted">✅ {t.installedNote}</p>
		{:else}
			<p class="text-sm text-muted">{t.installHint}</p>
			{#if app.installEvent}
				<button class="btn-primary" onclick={install}>{t.installApp}</button>
			{:else if app.isIOS}
				<p class="rounded-lg bg-surface-2 p-2 text-sm">{t.iosInstall}</p>
			{:else if app.isFirefox && app.isAndroid}
				<p class="rounded-lg bg-surface-2 p-2 text-sm">{t.firefoxAndroidInstall}</p>
			{:else if app.isFirefox}
				<p class="text-sm">{t.firefoxDesktopInstall}</p>
			{:else}
				<p class="text-sm">{t.installUnavailable}</p>
			{/if}
		{/if}
	</div>
{/if}
