/** Analiz için gereken, Mastodon hesap nesnesinin hafifletilmiş hâli. */
export interface MiniAccount {
	id: string;
	/** `kullanici` (yerel) veya `kullanici@instance` (uzak) */
	acct: string;
	username: string;
	displayName: string;
	url: string;
	avatar: string;
	bot: boolean;
	locked: boolean;
	followersCount: number;
	followingCount: number;
	statusesCount: number;
	/** YYYY-MM-DD ya da null */
	lastStatusAt: string | null;
	createdAt: string;
	/**
	 * Hesap yeni bir hesaba taşındıysa yeni hesap (kendi instance'ının gözünden).
	 * Eski taramalarda alan hiç yoktur (undefined); null = taşınmamış.
	 */
	movedTo?: MiniAccount | null;
}

/** Toplu takipten çıkmada asla seçilmeyecek hesap. */
export interface ProtectedAccount {
	sessionId: string;
	accountId: string;
	account: MiniAccount;
	addedAt: number;
}

/** Instance + kullanıcı başına bir oturum. Token tarayıcıdan dışarı çıkmaz. */
export interface Session {
	/** `kullanici@instance.tld` */
	id: string;
	instance: string;
	accessToken: string;
	accountId: string;
	acct: string;
	displayName: string;
	avatar: string;
	createdAt: number;
	/** Token'ın sahip olduğu izinler (boşluklu liste). Eski oturumlarda yok: sadece okuma. */
	scopes?: string;
	/** Token'ı veren OAuth uygulamasının `apps` tablosundaki anahtarı */
	appKey?: string;
}

/** Instance + redirect URI başına kaydedilen OAuth uygulaması. */
export interface RegisteredApp {
	/** `${instance}|${redirectUri}` */
	key: string;
	instance: string;
	redirectUri: string;
	clientId: string;
	clientSecret: string;
}

export interface Snapshot {
	id?: number;
	sessionId: string;
	takenAt: number;
	followers: MiniAccount[];
	following: MiniAccount[];
	/** Hesap takipçi listesini gizliyse veya tarama yarıda kaldıysa */
	partial: boolean;
}

export interface ScanProgress {
	phase: 'followers' | 'following' | 'saving' | 'done';
	fetched: number;
	total: number;
	/** Rate limit yüzünden beklenen süre (ms), yoksa 0 */
	waitingMs: number;
}

export type InteractionType = 'favourite' | 'reblog' | 'mention';

export interface InteractionCounts {
	favourite: number;
	reblog: number;
	mention: number;
}

/** One account's interactions with you in the analyzed period. */
export interface Interactor extends InteractionCounts {
	account: MiniAccount;
	total: number;
	/** ISO date-time of the most recent interaction */
	last: string;
}

/** Result of the latest interaction analysis of an account (one per session). */
export interface InteractionReport {
	sessionId: string;
	takenAt: number;
	/** Requested period in days */
	days: number;
	totals: InteractionCounts;
	/** Local calendar day (YYYY-MM-DD) → counts, oldest first */
	daily: ({ date: string } & InteractionCounts)[];
	/** Sorted by total, most active first */
	interactors: Interactor[];
	/** Oldest notification reached; earlier than the period start when the server kept enough history */
	oldestSeen: string | null;
	/** Stopped before the period start (server history ended or the safety limit hit) */
	truncated: boolean;
}

/** Sort orders for account lists */
export type SortKey = 'activity' | 'followers' | 'rate' | 'name';
