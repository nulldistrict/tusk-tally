import { db, deleteSessionData } from '../db';
import { revokeToken } from '../mastodon/oauth';
import type { Session } from '../types';

const ACTIVE_KEY = 'mastodon-analyzer:active-session';

/** All signed-in accounts on this device and the active one. */
class SessionStore {
	current = $state<Session | null>(null);
	all = $state<Session[]>([]);
	ready = $state(false);

	async init() {
		this.all = await db.sessions.orderBy('id').toArray();
		const activeId = localStorage.getItem(ACTIVE_KEY);
		this.current = this.all.find((s) => s.id === activeId) ?? this.all[0] ?? null;
		this.ready = true;
	}

	async activate(session: Session) {
		localStorage.setItem(ACTIVE_KEY, session.id);
		await this.init();
	}

	/**
	 * Signs out of an account (the active one by default) and revokes its token.
	 * With `wipe`, all of its data on this device is deleted too.
	 */
	async logout(wipe: boolean, target: Session | null = this.current) {
		if (!target) return;
		await revokeToken(target);
		if (wipe) await deleteSessionData(target.id);
		else await db.sessions.delete(target.id);
		if (localStorage.getItem(ACTIVE_KEY) === target.id) localStorage.removeItem(ACTIVE_KEY);
		await this.init();
	}
}

export const session = new SessionStore();
