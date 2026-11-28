<script lang="ts">
	import { resolve } from '$app/paths';
	import { i18n } from '#lib/i18n/i18n.svelte.js';
</script>

<svelte:head><title>{i18n.t.privacy} · {i18n.t.appName}</title></svelte:head>

<article class="mx-auto max-w-2xl space-y-4 py-6 leading-relaxed">
	<a href={resolve('/')} class="text-sm text-muted">← {i18n.t.back}</a>

	{#if i18n.locale === 'tr'}
		<h1 class="text-2xl font-bold">Gizlilik</h1>
		<p>Bu uygulama tamamen cihazında çalışır. Bir sunucu veya veritabanımız yok.</p>

		<h2 class="pt-2 text-lg font-semibold">Ne nerede saklanıyor?</h2>
		<ul class="list-disc space-y-1 pl-5">
			<li>
				<strong>Erişim token'ı</strong>, <strong>tarama geçmişin</strong> ve
				<strong>korunan hesapların</strong> sadece bu cihazın tarayıcı deposunda (IndexedDB) tutulur.
			</li>
			<li>
				Takipçi listeleri cihazından <strong>doğrudan kendi instance'ına</strong> yapılan isteklerle alınır;
				arada bizim sunucumuz yoktur.
			</li>
			<li>
				Giriş sadece <code>read:accounts</code> izniyle yapılır: profilini ve takip listelerini okuyabilir,
				hiçbir şey paylaşamaz, silemez veya değiştiremez.
			</li>
			<li>
				<strong>Etkileşim</strong> sayfası ilk açıldığında <code>read:notifications</code> izni ister.
				Bu cihazda bildirimlerin kendisi değil, sadece hesap ve gün başına toplamlar saklanır. Bu erişimi
				Ayarlar'dan kaldırabilirsin.
			</li>
			<li>
				Takip ettiklerini değiştiren bir özelliği (toplu takipten çıkma, taşınmış hesapları takip
				etme) kullanırsan, o anda ayrıca <code>write:follows</code> izni istenir. Bu izin sadece takip
				etme/çıkmaya yarar. Ayarlar'dan istediğin zaman sadece okuma iznine geri dönebilirsin.
			</li>
		</ul>

		<h2 class="pt-2 text-lg font-semibold">Barındırma</h2>
		<p>
			Uygulama dosyaları Cloudflare üzerinden statik dosya olarak sunulur; sunucuda uygulamaya ait
			hiçbir kod çalışmaz. Cloudflare, her web sitesinde olduğu gibi IP adresi ve tarayıcı bilgisi
			içeren standart erişim kayıtlarını görebilir; ancak token'ını, takipçi listeni veya analiz
			sonuçlarını göremez. Uygulama bir kez yüklendikten sonra çevrimdışı da açılır. Üçüncü parti
			analitik, reklam veya takip betiği kullanılmaz.
		</p>

		<h2 class="pt-2 text-lg font-semibold">Profil resimleri</h2>
		<p>
			Hesapların profil resimleri ilgili Mastodon instance'larından doğrudan yüklenir. Bu,
			Mastodon'u kullanırken de olan şeydir.
		</p>

		<h2 class="pt-2 text-lg font-semibold">Verilerini silmek</h2>
		<p>
			Ayarlar sayfasındaki "Çıkış yap ve tüm verileri sil" seçeneği token'ı instance tarafında iptal
			eder ve bu cihazdaki o hesaba ait tüm kayıtları siler.
		</p>
	{:else}
		<h1 class="text-2xl font-bold">Privacy</h1>
		<p>This app runs entirely on your device. There is no server or database of ours.</p>

		<h2 class="pt-2 text-lg font-semibold">What is stored where?</h2>
		<ul class="list-disc space-y-1 pl-5">
			<li>
				Your <strong>access token</strong>, <strong>scan history</strong> and
				<strong>protected accounts</strong> are kept only in this device's browser storage (IndexedDB).
			</li>
			<li>
				Follower lists are fetched by requests from your device <strong>
					directly to your own instance
				</strong>; no server of ours is involved.
			</li>
			<li>
				Sign-in only asks for <code>read:accounts</code>: it can read your profile and follow lists,
				and can't post, delete, or change anything.
			</li>
			<li>
				The <strong>Interactions</strong> page asks for <code>read:notifications</code> when you first
				open it. Only totals per account and per day are stored on this device, never the notifications
				themselves. You can remove this access in Settings.
			</li>
			<li>
				If you use a feature that changes who you follow (bulk unfollow, following moved accounts),
				<code>write:follows</code> is requested at that moment. It only allows following and unfollowing.
				You can go back to read-only access any time in Settings.
			</li>
		</ul>

		<h2 class="pt-2 text-lg font-semibold">Hosting</h2>
		<p>
			The app files are served as static files by Cloudflare; no app code runs on the server. Like
			any website host, Cloudflare can see standard access logs including IP address and browser
			information, but not your token, follower lists, or results. Once loaded, the app also opens
			offline. No third-party analytics, ads, or tracking scripts are used.
		</p>

		<h2 class="pt-2 text-lg font-semibold">Profile pictures</h2>
		<p>
			Avatars are loaded directly from the respective Mastodon instances, just like when you use
			Mastodon itself.
		</p>

		<h2 class="pt-2 text-lg font-semibold">Deleting your data</h2>
		<p>
			"Sign out and delete all data" in Settings revokes the token on your instance and deletes all
			records of that account from this device.
		</p>
	{/if}
</article>
