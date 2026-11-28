import { i18n } from '../i18n/i18n.svelte';
import type { InteractionCounts, InteractionReport, InteractionType, Interactor } from '../types';
import {
	msUntilReset,
	nextLink,
	rateLimitRemaining,
	sleep,
	toMini,
	type RawAccount
} from './fetch-accounts';

interface RawNotification {
	id: string;
	type: string;
	created_at: string;
	account: RawAccount;
}

const TYPES: InteractionType[] = ['favourite', 'reblog', 'mention'];
/** Upper bound so a huge account can't fetch forever (about 250 requests). */
const MAX_NOTIFICATIONS = 20_000;
const DAY = 24 * 60 * 60 * 1000;

export interface InteractionProgress {
	fetched: number;
	/** created_at of the oldest notification so far */
	oldest: string | null;
	waitingMs: number;
}

export interface FetchInteractionsOptions {
	instance: string;
	token: string;
	sessionId: string;
	days: number;
	signal?: AbortSignal;
	onProgress?: (p: InteractionProgress) => void;
}

/** Local calendar day, so the daily chart matches the user's own days. */
function localDay(iso: string): string {
	const d = new Date(iso);
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function emptyCounts(): InteractionCounts {
	return { favourite: 0, reblog: 0, mention: 0 };
}

/**
 * Reads favourites, boosts and mentions from the notifications API back to
 * `days` ago and aggregates them per account and per day. Only the aggregate
 * is kept; individual notifications aren't stored.
 */
export async function fetchInteractions(
	opts: FetchInteractionsOptions
): Promise<InteractionReport> {
	const { instance, token, days, signal } = opts;
	const since = Date.now() - days * DAY;
	const params = new URLSearchParams({ limit: '80' });
	for (const t of TYPES) params.append('types[]', t);
	let url: string | null = `https://${instance}/api/v1/notifications?${params}`;

	const byAccount = new Map<string, Interactor>();
	const byDay = new Map<string, InteractionCounts>();
	const totals = emptyCounts();
	let fetched = 0;
	let oldest: string | null = null;
	let reachedStart = false;
	let retries = 0;

	const report = (waitingMs = 0) => opts.onProgress?.({ fetched, oldest, waitingMs });

	while (url && !reachedStart && fetched < MAX_NOTIFICATIONS) {
		signal?.throwIfAborted();
		const res: Response = await fetch(url, {
			headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
			signal
		});
		if (res.status === 429) {
			const wait = msUntilReset(res);
			report(wait);
			await sleep(wait, signal);
			report(0);
			continue;
		}
		if (res.status >= 500 && retries < 3) {
			retries++;
			await sleep(2_000 * retries, signal);
			continue;
		}
		if (res.status === 401 || res.status === 403)
			throw new Error(i18n.t.errNotificationsPermission);
		if (!res.ok) throw new Error(i18n.t.errRequest(res.status));
		retries = 0;

		const page = await res.json<RawNotification[]>();
		for (const n of page) {
			if (Date.parse(n.created_at) < since) {
				reachedStart = true;
				break;
			}
			const type = n.type as InteractionType;
			if (!TYPES.includes(type) || !n.account) continue;
			fetched++;
			oldest = n.created_at;
			totals[type]++;

			const day = localDay(n.created_at);
			const dayCounts = byDay.get(day) ?? emptyCounts();
			dayCounts[type]++;
			byDay.set(day, dayCounts);

			const existing = byAccount.get(n.account.id);
			if (existing) {
				existing[type]++;
				existing.total++;
				// Notifications come newest first; keep the first (newest) date.
			} else {
				const entry: Interactor = {
					account: toMini(n.account),
					...emptyCounts(),
					total: 1,
					last: n.created_at
				};
				entry[type]++;
				byAccount.set(n.account.id, entry);
			}
		}
		report();
		url = page.length ? nextLink(res.headers.get('link')) : null;

		const remaining = rateLimitRemaining(res);
		if (url && !reachedStart && Number.isFinite(remaining) && remaining <= 3) {
			const wait = msUntilReset(res);
			report(wait);
			await sleep(wait, signal);
			report(0);
		}
	}

	// Fill empty days so the chart has a continuous axis.
	// Step by calendar day at noon so DST changes can't skip or repeat a day.
	const daily: InteractionReport['daily'] = [];
	const cursor = new Date(since);
	cursor.setHours(12, 0, 0, 0);
	const end = new Date();
	end.setHours(12, 0, 0, 0);
	for (; cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
		const date = localDay(cursor.toISOString());
		daily.push({ date, ...(byDay.get(date) ?? emptyCounts()) });
	}

	return {
		sessionId: opts.sessionId,
		takenAt: Date.now(),
		days,
		totals,
		daily,
		interactors: [...byAccount.values()].sort((a, b) => b.total - a.total),
		oldestSeen: oldest,
		truncated: !reachedStart
	};
}
