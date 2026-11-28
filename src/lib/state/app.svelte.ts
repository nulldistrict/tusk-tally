/**
 * App-shell state: install prompt, standalone detection and connectivity.
 * Listeners are attached at module load so an early `beforeinstallprompt`
 * isn't missed.
 */

interface BeforeInstallPromptEvent extends Event {
	prompt(): Promise<void>;
	userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const BANNER_KEY = 'mastodon-analyzer:install-banner-dismissed';

function detectStandalone(): boolean {
	return (
		matchMedia('(display-mode: standalone)').matches ||
		(navigator as Navigator & { standalone?: boolean }).standalone === true
	);
}

class AppShell {
	online = $state(true);
	standalone = $state(false);
	/** Chromium's deferred install prompt, if the browser offered one */
	installEvent = $state.raw<BeforeInstallPromptEvent | null>(null);
	bannerDismissed = $state(false);

	/** iOS/iPadOS Safari: no install prompt API, only "Add to Home Screen". */
	readonly isIOS: boolean;
	/** Firefox on desktop can't install web apps; Firefox for Android can (via its menu). */
	readonly isFirefox: boolean;
	readonly isAndroid: boolean;

	constructor() {
		// Build/prerender runs without a browser: keep defaults.
		if (typeof window === 'undefined') {
			this.isIOS = false;
			this.isFirefox = false;
			this.isAndroid = false;
			return;
		}
		this.isFirefox = /firefox|fxios/i.test(navigator.userAgent);
		this.isAndroid = /android/i.test(navigator.userAgent);
		this.isIOS =
			/iphone|ipad|ipod/i.test(navigator.userAgent) ||
			(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
		this.online = navigator.onLine;
		this.standalone = detectStandalone();
		try {
			this.bannerDismissed = localStorage.getItem(BANNER_KEY) === '1';
		} catch {
			/* ignore */
		}

		addEventListener('online', () => (this.online = true));
		addEventListener('offline', () => (this.online = false));
		addEventListener('beforeinstallprompt', (e) => {
			e.preventDefault();
			this.installEvent = e as BeforeInstallPromptEvent;
		});
		addEventListener('appinstalled', () => {
			this.installEvent = null;
			this.standalone = true;
		});
		matchMedia('(display-mode: standalone)').addEventListener(
			'change',
			() => (this.standalone = detectStandalone())
		);
	}

	/** Whether we can show some way to install (native prompt or iOS hint). */
	get installable(): boolean {
		return !this.standalone && (this.installEvent !== null || this.isIOS);
	}

	async install(): Promise<boolean> {
		const e = this.installEvent;
		if (!e) return false;
		await e.prompt();
		const { outcome } = await e.userChoice;
		this.installEvent = null;
		return outcome === 'accepted';
	}

	dismissBanner() {
		this.bannerDismissed = true;
		try {
			localStorage.setItem(BANNER_KEY, '1');
		} catch {
			/* ignore */
		}
	}
}

export const app = new AppShell();
