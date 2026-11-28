import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-cloudflare';
import { withPwa } from '@vite-pwa/sveltekit';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		// withPwa, sveltekit() eklentisini kendi içinde çalıştırır (SvelteKit 3 API'si).
		withPwa(
			{
				compilerOptions: {
					// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				// Static-assets deployment: unknown URLs get a rendered (SPA) 404 page.
				adapter: adapter({ fallback: 'spa' }),
				// Prerender edilen sayfalara hash tabanlı CSP <meta> etiketi eklenir.
				// connect-src https: zorunlu: kullanıcı herhangi bir instance'tan gelebilir.
				csp: {
					mode: 'hash',
					directives: {
						'default-src': ['self'],
						'script-src': ['self'],
						'style-src': ['self', 'unsafe-inline'],
						'img-src': ['self', 'https:', 'data:', 'blob:'],
						'connect-src': ['self', 'https:'],
						'font-src': ['self'],
						'manifest-src': ['self'],
						'worker-src': ['self'],
						'object-src': ['none'],
						'base-uri': ['self'],
						'form-action': ['self']
					}
				}
			},
			{
				registerType: 'prompt',
				injectRegister: false,
				manifest: {
					id: '/',
					name: 'Tusk Tally',
					short_name: 'Tusk Tally',
					description:
						'Analyze your Mastodon followers on your device: mutuals, inactive and moved accounts, changes over time.',
					lang: 'en',
					dir: 'ltr',
					categories: ['social', 'utilities'],
					theme_color: '#0f1020',
					background_color: '#0f1020',
					display: 'standalone',
					display_override: ['standalone', 'minimal-ui'],
					// Opening the app goes straight to the overview (sign-in redirects if needed).
					start_url: '/dashboard',
					scope: '/',
					// Re-use an open window instead of stacking new ones.
					launch_handler: { client_mode: ['navigate-existing', 'auto'] },
					icons: [
						{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
						{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
						{
							src: '/icons/icon-maskable-512.png',
							sizes: '512x512',
							type: 'image/png',
							purpose: 'maskable'
						}
					],
					// Long-press / right-click on the app icon.
					shortcuts: [
						{
							name: "Don't follow back",
							url: '/lists?tab=notFollowingBack',
							icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }]
						},
						{
							name: 'Moved accounts',
							url: '/lists?tab=moved',
							icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }]
						},
						{
							name: 'History',
							url: '/history',
							icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }]
						}
					]
				},
				generateSW: {
					// `/lists?tab=…` and `/?add=1` should open the precached page offline.
					ignoreURLParametersMatching: [/^utm_/, /^tab$/, /^add$/]
				},
				// Note: no runtime caching for Mastodon API requests; personal data never goes
				// into the service worker cache, only into IndexedDB.
				kit: {
					includeVersionFile: true
				}
			}
		)
	]
});
