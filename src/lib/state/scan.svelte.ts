import { db, requestPersistentStorage } from '../db';
import { fetchAllAccounts, fetchSelf } from '../mastodon/fetch-accounts';
import type { ScanProgress, Session, Snapshot } from '../types';

class ScanStore {
	running = $state(false);
	progress = $state<ScanProgress | null>(null);
	error = $state<string | null>(null);
	/** Her başarılı taramada artar; sayfalar veriyi yeniden yüklemek için izler. */
	version = $state(0);
	private controller: AbortController | null = null;

	async run(session: Session) {
		if (this.running) return;
		this.running = true;
		this.error = null;
		this.controller = new AbortController();
		const signal = this.controller.signal;
		// Telefon ekranı kapanırsa tarama kesilmesin diye (destekleniyorsa).
		const wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);

		try {
			const me = await fetchSelf(session.instance, session.accessToken);
			const base = {
				instance: session.instance,
				token: session.accessToken,
				accountId: me.id,
				signal
			};

			this.progress = { phase: 'followers', fetched: 0, total: me.followersCount, waitingMs: 0 };
			const followers = await fetchAllAccounts({
				...base,
				kind: 'followers',
				onPage: (n) => (this.progress = { ...this.progress!, fetched: n }),
				onWait: (ms) => (this.progress = { ...this.progress!, waitingMs: ms })
			});

			this.progress = { phase: 'following', fetched: 0, total: me.followingCount, waitingMs: 0 };
			const following = await fetchAllAccounts({
				...base,
				kind: 'following',
				onPage: (n) => (this.progress = { ...this.progress!, fetched: n }),
				onWait: (ms) => (this.progress = { ...this.progress!, waitingMs: ms })
			});

			this.progress = { ...this.progress, phase: 'saving' };
			const snapshot: Snapshot = {
				sessionId: session.id,
				takenAt: Date.now(),
				followers,
				following,
				// Sayılar listeden çok farklıysa (gizli/silinmiş hesaplar, federasyon gecikmesi) işaretle.
				partial:
					followers.length < me.followersCount * 0.9 || following.length < me.followingCount * 0.9
			};
			await db.snapshots.add(snapshot);
			await db.sessions.update(session.id, { displayName: me.displayName, avatar: me.avatar });
			this.progress = { ...this.progress, phase: 'done' };
			this.version++;
			// Ask to keep data only now, after a user action: Firefox shows a permission
			// prompt for this, which would be confusing on first launch.
			void requestPersistentStorage();
		} catch (e) {
			if ((e as Error).name !== 'AbortError') this.error = (e as Error).message;
			this.progress = null;
		} finally {
			await wakeLock?.release().catch(() => {});
			this.running = false;
			this.controller = null;
		}
	}

	cancel() {
		this.controller?.abort();
	}
}

export const scan = new ScanStore();
