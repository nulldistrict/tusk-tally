import type { MiniAccount, Snapshot } from './types';

const DAY = 24 * 60 * 60 * 1000;

export interface Relations {
	mutuals: MiniAccount[];
	/** Accounts you follow that don't follow you back */
	notFollowingBack: MiniAccount[];
	/** Accounts that follow you but you don't follow */
	fans: MiniAccount[];
}

export function relations(s: Pick<Snapshot, 'followers' | 'following'>): Relations {
	const followerIds = new Set(s.followers.map((a) => a.id));
	const followingIds = new Set(s.following.map((a) => a.id));
	return {
		mutuals: s.following.filter((a) => followerIds.has(a.id)),
		notFollowingBack: s.following.filter((a) => !followerIds.has(a.id)),
		fans: s.followers.filter((a) => !followingIds.has(a.id))
	};
}

function daysSince(iso: string | null, now: number): number {
	if (!iso) return Infinity;
	const t = Date.parse(iso);
	return Number.isFinite(t) ? (now - t) / DAY : Infinity;
}

/** Accounts whose last post is older than `days` (or that never posted). */
export function inactive(accounts: MiniAccount[], days = 90, now = Date.now()): MiniAccount[] {
	return accounts.filter((a) => daysSince(a.lastStatusAt, now) > days);
}

export function bots(accounts: MiniAccount[]): MiniAccount[] {
	return accounts.filter((a) => a.bot);
}

/** Accounts that moved to a new account. */
export function moved(accounts: MiniAccount[]): MiniAccount[] {
	return accounts.filter((a) => a.movedTo);
}

/** Whether the snapshot was taken by a version that records `movedTo`. */
export function hasMovedInfo(accounts: MiniAccount[]): boolean {
	return accounts.length === 0 || accounts.some((a) => a.movedTo !== undefined);
}

/**
 * Average posts per day over the account's lifetime. Accounts that have been
 * quiet for `quietDays` count as 0 so old, once-busy accounts don't rank high.
 */
export function postsPerDay(a: MiniAccount, now = Date.now(), quietDays = 30): number {
	if (daysSince(a.lastStatusAt, now) > quietDays) return 0;
	const ageDays = Math.max(1, daysSince(a.createdAt, now));
	return Number.isFinite(ageDays) ? a.statusesCount / ageDays : 0;
}

/** Most active accounts first; quiet accounts excluded. */
export function busiest(accounts: MiniAccount[], now = Date.now()): MiniAccount[] {
	return accounts
		.map((a) => ({ a, rate: postsPerDay(a, now) }))
		.filter((x) => x.rate > 0)
		.sort((x, y) => y.rate - x.rate)
		.map((x) => x.a);
}

export function domainOf(a: MiniAccount, localInstance: string): string {
	const at = a.acct.indexOf('@');
	return at === -1 ? localInstance : a.acct.slice(at + 1).toLowerCase();
}

/** Top `top` instances by account count, the rest grouped under `otherLabel`. */
export function instanceDistribution(
	accounts: MiniAccount[],
	localInstance: string,
	top = 8,
	otherLabel = 'Other'
): { name: string; value: number }[] {
	const counts = new Map<string, number>();
	for (const a of accounts) {
		const d = domainOf(a, localInstance);
		counts.set(d, (counts.get(d) ?? 0) + 1);
	}
	const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
	const head = sorted.slice(0, top).map(([name, value]) => ({ name, value }));
	const rest = sorted.slice(top).reduce((sum, [, v]) => sum + v, 0);
	if (rest > 0) head.push({ name: otherLabel, value: rest });
	return head;
}

export interface SnapshotDiff {
	newFollowers: MiniAccount[];
	lostFollowers: MiniAccount[];
	newFollowing: MiniAccount[];
	lostFollowing: MiniAccount[];
}

export function diff(
	prev: Pick<Snapshot, 'followers' | 'following'>,
	curr: Pick<Snapshot, 'followers' | 'following'>
): SnapshotDiff {
	const delta = (a: MiniAccount[], b: MiniAccount[]) => {
		const ids = new Set(a.map((x) => x.id));
		return b.filter((x) => !ids.has(x.id));
	};
	return {
		newFollowers: delta(prev.followers, curr.followers),
		lostFollowers: delta(curr.followers, prev.followers),
		newFollowing: delta(prev.following, curr.following),
		lostFollowing: delta(curr.following, prev.following)
	};
}

/** Opens the account on your own instance (follow/unfollow happens there). */
export function profileOnHome(a: MiniAccount, homeInstance: string): string {
	return `https://${homeInstance}/@${a.acct}`;
}
