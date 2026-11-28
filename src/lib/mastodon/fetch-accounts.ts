import { i18n } from '../i18n/i18n.svelte';
import type { MiniAccount } from '../types';

/** Mastodon'un ham (snake_case) hesap JSON'unun ihtiyacımız olan kısmı. */
export interface RawAccount {
	id: string;
	acct: string;
	username: string;
	display_name: string;
	url: string;
	avatar_static?: string;
	avatar: string;
	bot: boolean;
	locked: boolean;
	followers_count: number;
	following_count: number;
	statuses_count: number;
	last_status_at: string | null;
	created_at: string;
	moved?: RawAccount | null;
}

export function toMini(a: RawAccount): MiniAccount {
	return {
		id: a.id,
		acct: a.acct,
		username: a.username,
		displayName: a.display_name || a.username,
		url: a.url,
		avatar: a.avatar_static || a.avatar,
		bot: !!a.bot,
		locked: !!a.locked,
		followersCount: a.followers_count ?? 0,
		followingCount: a.following_count ?? 0,
		statusesCount: a.statuses_count ?? 0,
		lastStatusAt: a.last_status_at ?? null,
		createdAt: a.created_at,
		// Sadece bir seviye: yeni hesabın da taşınmış olması nadir ve önemsiz.
		movedTo: a.moved ? { ...toMini({ ...a.moved, moved: null }), movedTo: null } : null
	};
}

export function nextLink(header: string | null): string | null {
	if (!header) return null;
	for (const part of header.split(',')) {
		const m = part.match(/<([^>]+)>\s*;\s*rel="?next"?/);
		if (m) return m[1];
	}
	return null;
}

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		const t = setTimeout(resolve, ms);
		signal?.addEventListener(
			'abort',
			() => {
				clearTimeout(t);
				reject(new DOMException('Aborted', 'AbortError'));
			},
			{ once: true }
		);
	});
}

/** Remaining requests in the rate-limit window, or NaN when the server doesn't say. */
export function rateLimitRemaining(res: Response): number {
	const raw = res.headers.get('x-ratelimit-remaining');
	return raw === null || raw.trim() === '' ? NaN : Number(raw);
}

export function msUntilReset(res: Response): number {
	const reset = res.headers.get('x-ratelimit-reset');
	const at = reset ? Date.parse(reset) : NaN;
	const ms = Number.isFinite(at) ? at - Date.now() : 60_000;
	return Math.min(Math.max(ms, 1_000), 5 * 60_000) + 500;
}

export interface FetchOptions {
	instance: string;
	token: string;
	accountId: string;
	kind: 'followers' | 'following';
	signal?: AbortSignal;
	onPage?: (fetched: number) => void;
	onWait?: (ms: number) => void;
}

/**
 * Bir hesabın tüm takipçi/takip listesini sayfa sayfa çeker.
 * Rate limit başlıklarına bakar; limit dolmak üzereyse sıfırlanmayı bekler.
 */
export async function fetchAllAccounts(opts: FetchOptions): Promise<MiniAccount[]> {
	const { instance, token, accountId, kind, signal } = opts;
	let url: string | null =
		`https://${instance}/api/v1/accounts/${encodeURIComponent(accountId)}/${kind}?limit=80`;
	const out = new Map<string, MiniAccount>();
	let retries = 0;

	while (url) {
		signal?.throwIfAborted();
		const res: Response = await fetch(url, {
			headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
			signal
		});

		if (res.status === 429) {
			const wait = msUntilReset(res);
			opts.onWait?.(wait);
			await sleep(wait, signal);
			opts.onWait?.(0);
			continue;
		}
		if (res.status >= 500 && retries < 3) {
			retries++;
			await sleep(2_000 * retries, signal);
			continue;
		}
		if (!res.ok) {
			if (res.status === 401 || res.status === 403) {
				throw new Error(i18n.t.errSessionInvalid);
			}
			throw new Error(i18n.t.errListFetch(res.status));
		}
		retries = 0;

		const page = await res.json<RawAccount[]>();
		for (const a of page) out.set(a.id, toMini(a));
		opts.onPage?.(out.size);

		url = page.length ? nextLink(res.headers.get('link')) : null;

		const remaining = rateLimitRemaining(res);
		if (url && Number.isFinite(remaining) && remaining <= 3) {
			const wait = msUntilReset(res);
			opts.onWait?.(wait);
			await sleep(wait, signal);
			opts.onWait?.(0);
		}
	}
	return [...out.values()];
}

/** Takipçi sayısı gibi güncel profil bilgisini almak için. */
export async function fetchSelf(instance: string, token: string): Promise<MiniAccount> {
	const res = await fetch(`https://${instance}/api/v1/accounts/verify_credentials`, {
		headers: { Authorization: `Bearer ${token}` }
	});
	if (!res.ok) {
		if (res.status === 401) throw new Error(i18n.t.errSessionExpired);
		throw new Error(i18n.t.errProfileFetch(res.status));
	}
	return toMini(await res.json<RawAccount>());
}
