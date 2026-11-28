import { i18n } from '../i18n/i18n.svelte';
import { msUntilReset, sleep } from './fetch-accounts';

export type FollowResult = 'following' | 'requested' | 'not-following' | 'gone';

export interface FollowRequestOptions {
	instance: string;
	token: string;
	accountId: string;
	follow: boolean;
	signal?: AbortSignal;
	onWait?: (ms: number) => void;
}

/**
 * Bir hesabı takip eder ya da takipten çıkar. İstek limitine takılırsa
 * sıfırlanmayı bekleyip tekrar dener.
 */
export async function setFollow(opts: FollowRequestOptions): Promise<FollowResult> {
	const { instance, token, accountId, follow, signal } = opts;
	const url = `https://${instance}/api/v1/accounts/${encodeURIComponent(accountId)}/${follow ? 'follow' : 'unfollow'}`;
	let retries = 0;

	for (;;) {
		signal?.throwIfAborted();
		const res = await fetch(url, {
			method: 'POST',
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
		// Hesap silinmiş ya da askıya alınmış: takip zaten yok sayılır.
		if (res.status === 404 || res.status === 410) return 'gone';
		if (res.status === 401 || res.status === 403) {
			throw new PermissionError();
		}
		if (!res.ok) throw new Error(i18n.t.errRequest(res.status));

		const rel = await res.json<{ following?: boolean; requested?: boolean }>();
		if (rel.following) return 'following';
		if (rel.requested) return 'requested';
		return 'not-following';
	}
}

export class PermissionError extends Error {
	constructor() {
		super(i18n.t.errWritePermission);
		this.name = 'PermissionError';
	}
}
