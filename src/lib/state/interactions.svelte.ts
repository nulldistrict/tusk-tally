import { db } from '../db';
import { fetchInteractions, type InteractionProgress } from '../mastodon/notifications';
import type { InteractionReport, Session } from '../types';

/** Latest interaction report of the active account and the running analysis. */
class InteractionsStore {
	report = $state.raw<InteractionReport | null>(null);
	running = $state(false);
	progress = $state<InteractionProgress | null>(null);
	error = $state<string | null>(null);
	private controller: AbortController | null = null;
	private sessionId = '';

	async load(sessionId: string) {
		if (sessionId === this.sessionId) return;
		this.sessionId = sessionId;
		this.report = null;
		const saved = await db.interactions.get(sessionId);
		if (sessionId === this.sessionId) this.report = saved ?? null;
	}

	async run(session: Session, days: number) {
		if (this.running) return;
		this.running = true;
		this.error = null;
		this.progress = { fetched: 0, oldest: null, waitingMs: 0 };
		this.controller = new AbortController();
		const wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);
		try {
			const report = await fetchInteractions({
				instance: session.instance,
				token: session.accessToken,
				sessionId: session.id,
				days,
				signal: this.controller.signal,
				onProgress: (p) => (this.progress = p)
			});
			await db.interactions.put(report);
			if (session.id === this.sessionId) this.report = report;
		} catch (e) {
			if ((e as Error).name !== 'AbortError') this.error = (e as Error).message;
		} finally {
			await wakeLock?.release().catch(() => {});
			this.progress = null;
			this.controller = null;
			this.running = false;
		}
	}

	cancel() {
		this.controller?.abort();
	}

	async clear(sessionId: string) {
		await db.interactions.delete(sessionId);
		if (sessionId === this.sessionId) this.report = null;
	}
}

export const interactions = new InteractionsStore();
