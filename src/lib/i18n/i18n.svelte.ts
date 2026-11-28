import { en, type Messages } from './en';
import { tr } from './tr';

export type Locale = 'en' | 'tr';
export const LOCALES: { id: Locale; label: string }[] = [
	{ id: 'en', label: 'English' },
	{ id: 'tr', label: 'Türkçe' }
];

const STORAGE_KEY = 'mastodon-analyzer:locale';
const DAY = 24 * 60 * 60 * 1000;

class I18n {
	/** Varsayılan dil İngilizce; kullanıcı seçimi cihazda hatırlanır. */
	locale = $state<Locale>('en');

	get t(): Messages {
		return this.locale === 'tr' ? tr : en;
	}

	/** Intl API'leri için BCP 47 etiketi */
	get tag(): string {
		return this.locale === 'tr' ? 'tr-TR' : 'en-US';
	}

	init() {
		try {
			const saved = localStorage.getItem(STORAGE_KEY);
			if (saved === 'en' || saved === 'tr') this.locale = saved;
		} catch {
			/* depolama erişilemez: varsayılanla devam */
		}
		document.documentElement.lang = this.locale;
	}

	set(locale: Locale) {
		this.locale = locale;
		document.documentElement.lang = locale;
		try {
			localStorage.setItem(STORAGE_KEY, locale);
		} catch {
			/* yok say */
		}
	}

	num(x: number): string {
		return new Intl.NumberFormat(this.tag).format(x);
	}

	dateTime(ts: number): string {
		return new Intl.DateTimeFormat(this.tag, { dateStyle: 'medium', timeStyle: 'short' }).format(
			ts
		);
	}

	/** "3 days ago" / "3 gün önce"; Mastodon'un YYYY-MM-DD biçimli tarihleri için. */
	relative(iso: string | null, now = Date.now()): string {
		if (!iso) return this.t.neverPosted;
		const t = Date.parse(iso);
		if (!Number.isFinite(t)) return this.t.unknown;
		const days = Math.max(0, Math.floor((now - t) / DAY));
		const rtf = new Intl.RelativeTimeFormat(this.tag, { numeric: 'auto' });
		if (days < 30) return rtf.format(-days, 'day');
		if (days < 365) return rtf.format(-Math.floor(days / 30), 'month');
		return rtf.format(-Math.floor(days / 365), 'year');
	}
}

export const i18n = new I18n();
