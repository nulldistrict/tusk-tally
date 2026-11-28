import { latestSnapshots, snapshotHistory, type SnapshotSummary } from '../db';
import type { Snapshot } from '../types';

/** Latest two snapshots and count history of the active session, shared across pages. */
class SnapshotStore {
	latest = $state.raw<Snapshot | null>(null);
	previous = $state.raw<Snapshot | null>(null);
	history = $state.raw<SnapshotSummary[]>([]);
	loading = $state(false);
	private loadedKey = '';
	private sessionId = '';

	async load(sessionId: string, version: number, force = false) {
		const key = `${sessionId}:${version}`;
		if (!force && key === this.loadedKey) return;
		this.loadedKey = key;
		// Switching accounts: never show the previous account's data meanwhile.
		if (sessionId !== this.sessionId) {
			this.sessionId = sessionId;
			this.latest = this.previous = null;
			this.history = [];
		}
		this.loading = true;
		const [snaps, hist] = await Promise.all([
			latestSnapshots(sessionId, 2),
			snapshotHistory(sessionId)
		]);
		if (key !== this.loadedKey) return; // a newer load started
		this.latest = snaps[0] ?? null;
		this.previous = snaps[1] ?? null;
		this.history = hist;
		this.loading = false;
	}

	reset() {
		this.latest = this.previous = null;
		this.history = [];
		this.loadedKey = '';
		this.sessionId = '';
	}
}

export const snapshots = new SnapshotStore();
