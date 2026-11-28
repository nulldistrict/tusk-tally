import { db, latestSnapshots } from '../db';
import { setFollow } from '../mastodon/follows';
import { sleep } from '../mastodon/fetch-accounts';
import type { MiniAccount, Session } from '../types';
import { scan } from './scan.svelte';

/** Pause between requests so we don't hammer the instance or look like spam. */
const GAP_MS = 350;

/**
 * - `unfollow`: unfollow the accounts
 * - `follow`: follow the accounts (e.g. follow back)
 * - `refollow`: follow again what the last unfollow removed (undo)
 * - `migrate`: follow each account's `movedTo`, then unfollow the old account
 */
export type BulkMode = 'unfollow' | 'follow' | 'refollow' | 'migrate';
/** Modes a user can start from a selection (refollow is only via undo). */
export type DialogMode = Exclude<BulkMode, 'refollow'>;

class BulkStore {
	running = $state(false);
	mode = $state<BulkMode>('unfollow');
	total = $state(0);
	done = $state(0);
	waitingMs = $state(0);
	error = $state<string | null>(null);
	cancelled = $state(false);
	/** Accounts unfollowed by the last unfollow run (for undo) */
	lastUnfollowed = $state.raw<MiniAccount[]>([]);
	/** Session the undo list belongs to */
	undoSessionId = $state('');
	/** Accounts that succeeded in the last run */
	succeeded = $state(0);
	failed = $state.raw<MiniAccount[]>([]);
	/** Follow requests sent to locked accounts */
	requested = $state(0);
	private controller: AbortController | null = null;

	run(session: Session, accounts: MiniAccount[], mode: Exclude<BulkMode, 'refollow'>) {
		return this.execute(session, accounts, mode);
	}

	/** Follows the accounts from the last unfollow again. */
	undo(session: Session) {
		if (this.undoSessionId !== session.id) return;
		return this.execute(session, this.lastUnfollowed, 'refollow');
	}

	canUndo(sessionId: string): boolean {
		return this.undoSessionId === sessionId && this.lastUnfollowed.length > 0;
	}

	cancel() {
		this.controller?.abort();
	}

	private async execute(session: Session, accounts: MiniAccount[], mode: BulkMode) {
		if (this.running || accounts.length === 0) return;
		this.running = true;
		this.mode = mode;
		this.total = accounts.length;
		this.done = 0;
		this.succeeded = 0;
		this.error = null;
		this.cancelled = false;
		this.failed = [];
		this.requested = 0;
		this.controller = new AbortController();
		const signal = this.controller.signal;
		const wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);

		const base = {
			instance: session.instance,
			token: session.accessToken,
			signal,
			onWait: (ms: number) => (this.waitingMs = ms)
		};
		const removed: MiniAccount[] = [];
		const added: MiniAccount[] = [];
		const failed: MiniAccount[] = [];

		try {
			for (const account of accounts) {
				try {
					if (mode === 'unfollow') {
						await setFollow({ ...base, accountId: account.id, follow: false });
						removed.push(account);
					} else if (mode === 'follow' || mode === 'refollow') {
						const r = await setFollow({ ...base, accountId: account.id, follow: true });
						if (r === 'following') added.push(account);
						else if (r === 'requested') this.requested++;
						else failed.push(account);
					} else {
						const target = account.movedTo;
						const r = target
							? await setFollow({ ...base, accountId: target.id, follow: true })
							: 'gone';
						if (target && (r === 'following' || r === 'requested')) {
							if (r === 'requested') this.requested++;
							else added.push(target);
							await setFollow({ ...base, accountId: account.id, follow: false });
							removed.push(account);
						} else failed.push(account);
					}
				} catch (e) {
					const err = e as Error;
					if (err.name === 'AbortError' || err.name === 'PermissionError') throw err;
					failed.push(account);
				}
				this.done++;
				if (this.done < this.total) await sleep(GAP_MS, signal);
			}
		} catch (e) {
			const err = e as Error;
			if (err.name === 'AbortError') this.cancelled = true;
			else this.error = err.message;
		} finally {
			this.failed = failed;
			this.waitingMs = 0;
			if (mode === 'unfollow') {
				this.lastUnfollowed = removed;
				this.undoSessionId = session.id;
				this.succeeded = removed.length;
			} else if (mode === 'refollow') {
				const back = new Set(added.map((a) => a.id));
				this.lastUnfollowed = this.lastUnfollowed.filter((a) => !back.has(a.id));
				this.succeeded = added.length;
			} else if (mode === 'follow') {
				this.succeeded = added.length;
			} else {
				this.succeeded = removed.length;
			}
			await this.applyToSnapshot(session.id, removed, added);
			await wakeLock?.release().catch(() => {});
			this.controller = null;
			this.running = false;
		}
	}

	/**
	 * Updates the following list of the latest snapshot so lists are right
	 * without a rescan. The next scan records the real state anyway.
	 */
	private async applyToSnapshot(sessionId: string, removed: MiniAccount[], added: MiniAccount[]) {
		if (removed.length === 0 && added.length === 0) return;
		const [latest] = await latestSnapshots(sessionId, 1);
		if (!latest?.id) return;
		const drop = new Set([...removed, ...added].map((a) => a.id));
		const following = [...latest.following.filter((a) => !drop.has(a.id)), ...added];
		await db.snapshots.update(latest.id, { following });
		scan.version++;
	}
}

export const bulk = new BulkStore();
