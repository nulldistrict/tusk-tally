import Dexie, { type EntityTable } from 'dexie';
import { i18n } from './i18n/i18n.svelte';
import type {
	InteractionReport,
	ProtectedAccount,
	RegisteredApp,
	Session,
	Snapshot
} from './types';

class AnalyzerDB extends Dexie {
	sessions!: EntityTable<Session, 'id'>;
	apps!: EntityTable<RegisteredApp, 'key'>;
	snapshots!: EntityTable<Snapshot, 'id'>;
	protected!: Dexie.Table<ProtectedAccount, [string, string]>;
	interactions!: EntityTable<InteractionReport, 'sessionId'>;

	constructor() {
		super('mastodon-analyzer');
		this.version(1).stores({
			sessions: 'id, instance',
			apps: 'key, instance',
			snapshots: '++id, sessionId, [sessionId+takenAt]'
		});
		this.version(2).stores({
			protected: '[sessionId+accountId], sessionId'
		});
		this.version(3).stores({
			interactions: 'sessionId'
		});
	}
}

export const db = new AnalyzerDB();

/** Asks the browser not to evict our data (iOS clears unused sites otherwise). */
export async function requestPersistentStorage(): Promise<boolean> {
	try {
		if (await navigator.storage?.persisted?.()) return true;
		if (navigator.storage?.persist) return await navigator.storage.persist();
	} catch {
		/* not supported */
	}
	return false;
}

function bySession(sessionId: string) {
	return db.snapshots
		.where('[sessionId+takenAt]')
		.between([sessionId, Dexie.minKey], [sessionId, Dexie.maxKey]);
}

export async function latestSnapshots(sessionId: string, limit = 2): Promise<Snapshot[]> {
	return bySession(sessionId).reverse().limit(limit).toArray();
}

export interface SnapshotSummary {
	id: number;
	takenAt: number;
	followers: number;
	following: number;
}

/** Counts only, oldest first (used for charts and the history picker). */
export async function snapshotHistory(sessionId: string): Promise<SnapshotSummary[]> {
	const rows: SnapshotSummary[] = [];
	await bySession(sessionId).each((s) =>
		rows.push({
			id: s.id!,
			takenAt: s.takenAt,
			followers: s.followers.length,
			following: s.following.length
		})
	);
	return rows;
}

export interface ExportFile {
	format: 'mastodon-analyzer-export';
	version: 1 | 2;
	exportedAt: number;
	snapshots: Snapshot[];
	protected?: ProtectedAccount[];
}

/** Tokens are never exported; only scan history and protected accounts. */
export async function exportData(sessionId: string): Promise<ExportFile> {
	const [snapshots, protectedAccounts] = await Promise.all([
		db.snapshots.where('sessionId').equals(sessionId).toArray(),
		db.protected.where('sessionId').equals(sessionId).toArray()
	]);
	return {
		format: 'mastodon-analyzer-export',
		version: 2,
		exportedAt: Date.now(),
		snapshots,
		protected: protectedAccounts
	};
}

/** Returns the number of imported snapshots. */
export async function importData(sessionId: string, file: unknown): Promise<number> {
	const data = file as Partial<ExportFile>;
	if (data?.format !== 'mastodon-analyzer-export' || !Array.isArray(data.snapshots)) {
		throw new Error(i18n.t.errImportInvalid);
	}
	const existing = new Set(
		(await db.snapshots.where('sessionId').equals(sessionId).toArray()).map((s) => s.takenAt)
	);
	const fresh = data.snapshots
		.filter((s) => typeof s.takenAt === 'number' && Array.isArray(s.followers))
		.filter((s) => !existing.has(s.takenAt))
		.map((s): Snapshot => {
			const copy: Snapshot = { ...s, sessionId };
			delete copy.id;
			return copy;
		});
	const protectedAccounts = (data.protected ?? [])
		.filter((p) => typeof p.accountId === 'string' && p.account)
		.map((p) => ({ ...p, sessionId }));
	await db.transaction('rw', db.snapshots, db.protected, async () => {
		await db.snapshots.bulkAdd(fresh);
		await db.protected.bulkPut(protectedAccounts);
	});
	return fresh.length;
}

export async function deleteSessionData(sessionId: string): Promise<void> {
	await db.transaction(
		'rw',
		[db.sessions, db.snapshots, db.protected, db.interactions],
		async () => {
			await db.snapshots.where('sessionId').equals(sessionId).delete();
			await db.protected.where('sessionId').equals(sessionId).delete();
			await db.interactions.delete(sessionId);
			await db.sessions.delete(sessionId);
		}
	);
}
