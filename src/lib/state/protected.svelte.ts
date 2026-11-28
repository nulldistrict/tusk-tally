import { SvelteMap } from 'svelte/reactivity';
import { db } from '../db';
import type { MiniAccount } from '../types';

/** Protected accounts of the active session, kept in memory for quick lookups. */
class ProtectedStore {
	/** accountId → account as it was when protected */
	accounts = new SvelteMap<string, MiniAccount>();
	private sessionId = '';

	async load(sessionId: string) {
		if (sessionId === this.sessionId) return;
		this.sessionId = sessionId;
		const rows = await db.protected.where('sessionId').equals(sessionId).toArray();
		this.accounts.clear();
		for (const r of rows) this.accounts.set(r.accountId, r.account);
	}

	has(id: string): boolean {
		return this.accounts.has(id);
	}

	async add(sessionId: string, accounts: MiniAccount[]) {
		const now = Date.now();
		await db.protected.bulkPut(
			accounts.map((account) => ({ sessionId, accountId: account.id, account, addedAt: now }))
		);
		for (const a of accounts) this.accounts.set(a.id, a);
	}

	async remove(sessionId: string, ids: string[]) {
		await db.protected.bulkDelete(ids.map((id) => [sessionId, id] as [string, string]));
		for (const id of ids) this.accounts.delete(id);
	}

	/** Forces a reload next time (e.g. after an import). */
	invalidate() {
		this.sessionId = '';
	}
}

export const protectedAccounts = new ProtectedStore();
