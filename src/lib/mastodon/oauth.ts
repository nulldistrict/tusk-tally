import { createRestAPIClient } from 'masto';
import { db } from '../db';
import { i18n } from '../i18n/i18n.svelte';
import type { RegisteredApp, Session } from '../types';

/**
 * Sign-in uses the narrowest scope: `read:accounts` is enough for the profile
 * and follower/following lists. Extra scopes are requested only when a
 * feature that needs them is first used.
 */
export const READ_SCOPES = 'read:accounts';
/** Bulk unfollow / following moved accounts */
export const FOLLOW_SCOPE = 'write:follows';
/** Interaction analysis (favourites, boosts, mentions) */
export const NOTIFICATIONS_SCOPE = 'read:notifications';
/**
 * The app registration covers every scope we may ever ask for: Mastodon only
 * authorizes scopes that are a subset of the registered ones. Users are still
 * asked only for what they use.
 */
const APP_SCOPES = [READ_SCOPES, NOTIFICATIONS_SCOPE, FOLLOW_SCOPE].join(' ');
const APP_NAME = 'Tusk Tally';
const PENDING_KEY = 'mastodon-analyzer:pending-login';
const PENDING_TTL_MS = 15 * 60 * 1000;

interface PendingLogin {
	state: string;
	verifier: string;
	instance: string;
	scopes: string;
	/** Girişten sonra dönülecek uygulama içi yol */
	returnTo: string;
	createdAt: number;
}

export interface LoginResult {
	session: Session;
	returnTo: string;
}

function appKey(instance: string, uri: string): string {
	return `${instance}|${uri}|${APP_SCOPES}`;
}

function grantedScopes(session: Session): string[] {
	return (session.scopes ?? READ_SCOPES).split(/\s+/).filter(Boolean);
}

/** Whether the session has a scope (`write` also covers `write:follows`, etc.). */
export function hasScope(session: Session, scope: string): boolean {
	const granted = grantedScopes(session);
	return granted.includes(scope) || granted.includes(scope.split(':')[0]);
}

/** Current scopes plus `scope`, for asking one more permission without losing others. */
export function scopesWith(session: Session, scope: string): string {
	return [...new Set([...grantedScopes(session), scope])].join(' ');
}

/** Current scopes minus `scope` (always keeps the base read scope). */
export function scopesWithout(session: Session, scope: string): string {
	const rest = grantedScopes(session).filter((s) => s !== scope && s !== scope.split(':')[0]);
	return [...new Set([READ_SCOPES, ...rest])].join(' ');
}

/** `@ben@mastodon.social`, `https://mastodon.social/about` → `mastodon.social` */
export function normalizeInstance(input: string): string {
	let value = input.trim().toLowerCase();
	if (!value) throw new Error(i18n.t.errInstanceEmpty);
	// @kullanici@instance biçimi
	const handle = value.match(/^@?[^@\s/]+@([^@\s/]+)$/);
	if (handle) value = handle[1];
	value = value.replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0];
	if (!/^(?=.{1,253}$)([a-z0-9-]+\.)+[a-z0-9-]{2,}(:\d+)?$/.test(value)) {
		throw new Error(i18n.t.errInstanceInvalid);
	}
	return value;
}

export function redirectUri(): string {
	return `${location.origin}/callback`;
}

async function getOrRegisterApp(instance: string): Promise<RegisteredApp> {
	const uri = redirectUri();
	const key = appKey(instance, uri);
	const cached = await db.apps.get(key);
	if (cached) return cached;

	// Plain form POST (a "simple" request: no CORS preflight that some proxies/WAFs
	// mishandle), and we check the response ourselves so a non-JSON answer (bot
	// challenge page, proxy error) gives a useful message instead of empty fields.
	const res = await fetch(`https://${instance}/api/v1/apps`, {
		method: 'POST',
		headers: { Accept: 'application/json' },
		body: new URLSearchParams({
			client_name: APP_NAME,
			redirect_uris: uri,
			scopes: APP_SCOPES,
			website: location.origin
		})
	});
	const type = res.headers.get('content-type') ?? '';
	const body = type.includes('json')
		? await res.json<{ client_id?: string; client_secret?: string; error?: string }>()
		: null;
	if (!res.ok || !body?.client_id || !body.client_secret) {
		const detail = body?.error ?? `HTTP ${res.status}${type ? `, ${type.split(';')[0]}` : ''}`;
		throw new Error(i18n.t.errAppRegistration(detail));
	}
	const app = { clientId: body.client_id, clientSecret: body.client_secret };
	const record: RegisteredApp = {
		key,
		instance,
		redirectUri: uri,
		clientId: app.clientId,
		clientSecret: app.clientSecret
	};
	await db.apps.put(record);
	return record;
}

function randomString(bytes = 32): string {
	return base64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

function base64url(data: Uint8Array): string {
	let s = '';
	for (const b of data) s += String.fromCharCode(b);
	return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function pkceChallenge(verifier: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
	return base64url(new Uint8Array(digest));
}

/**
 * Uygulamayı kaydeder ve kullanıcıyı instance'ın yetkilendirme sayfasına yollar.
 * `scopes` ile ek izin istenebilir; `returnTo` girişten sonra açılacak sayfadır.
 */
export async function startLogin(
	rawInstance: string,
	scopes: string = READ_SCOPES,
	returnTo = '/dashboard'
): Promise<void> {
	const instance = normalizeInstance(rawInstance);
	const app = await getOrRegisterApp(instance);
	const verifier = randomString(48);
	const state = randomString(16);

	const pending: PendingLogin = {
		state,
		verifier,
		instance,
		scopes,
		returnTo: returnTo.startsWith('/') ? returnTo : '/dashboard',
		createdAt: Date.now()
	};
	// Aynı pencerede yönlendirme yapıyoruz (popup yok); iOS PWA'da en güvenilir yol bu.
	localStorage.setItem(PENDING_KEY, JSON.stringify(pending));

	const url = new URL(`https://${instance}/oauth/authorize`);
	url.search = new URLSearchParams({
		client_id: app.clientId,
		redirect_uri: app.redirectUri,
		response_type: 'code',
		scope: scopes,
		state,
		// Mastodon 4.3+ PKCE destekler; eski sürümler bu parametreleri yok sayar.
		code_challenge: await pkceChallenge(verifier),
		code_challenge_method: 'S256'
	}).toString();
	location.assign(url.toString());
}

/** /callback sayfasında çağrılır: kodu token'a çevirir ve oturumu kaydeder. */
export async function completeLogin(params: URLSearchParams): Promise<LoginResult> {
	const error = params.get('error');
	if (error) {
		throw new Error(
			error === 'access_denied'
				? i18n.t.errAccessDenied
				: (params.get('error_description') ?? error)
		);
	}
	const code = params.get('code');
	const state = params.get('state');
	const raw = localStorage.getItem(PENDING_KEY);
	localStorage.removeItem(PENDING_KEY);
	if (!code || !state || !raw) {
		throw new Error(i18n.t.errLoginStateMissing);
	}
	const pending = JSON.parse(raw) as PendingLogin;
	if (pending.state !== state) throw new Error(i18n.t.errStateMismatch);
	if (Date.now() - pending.createdAt > PENDING_TTL_MS) {
		throw new Error(i18n.t.errLoginExpired);
	}

	const app = await db.apps.get(appKey(pending.instance, redirectUri()));
	if (!app) throw new Error(i18n.t.errAppMissing);

	const res = await fetch(`https://${pending.instance}/oauth/token`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			grant_type: 'authorization_code',
			code,
			client_id: app.clientId,
			client_secret: app.clientSecret,
			redirect_uri: app.redirectUri,
			code_verifier: pending.verifier,
			scope: pending.scopes
		})
	});
	if (!res.ok) throw new Error(i18n.t.errToken(res.status));
	const token = await res.json<{ access_token: string; scope?: string }>();

	const masto = createRestAPIClient({
		url: `https://${pending.instance}`,
		accessToken: token.access_token
	});
	const me = await masto.v1.accounts.verifyCredentials();

	const session: Session = {
		id: `${me.username}@${pending.instance}`,
		instance: pending.instance,
		accessToken: token.access_token,
		accountId: me.id,
		acct: me.username,
		displayName: me.displayName || me.username,
		avatar: me.avatarStatic || me.avatar,
		createdAt: Date.now(),
		scopes: token.scope || pending.scopes,
		appKey: app.key
	};
	const previous = await db.sessions.get(session.id);
	await db.sessions.put(session);
	// İzin değiştiyse (ör. yazma izni eklendi/kaldırıldı) eski token'ı iptal et.
	if (previous && previous.accessToken !== session.accessToken) await revokeToken(previous);
	return { session, returnTo: pending.returnTo || '/dashboard' };
}

/** Token'ı instance tarafında da geçersiz kılar. Hata olursa sessizce devam eder. */
export async function revokeToken(session: Session): Promise<void> {
	// Eski oturumlarda appKey yok: ilk sürümün anahtar biçimine düş.
	const app = await db.apps.get(session.appKey ?? `${session.instance}|${redirectUri()}`);
	if (!app) return;
	try {
		await fetch(`https://${session.instance}/oauth/revoke`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({
				client_id: app.clientId,
				client_secret: app.clientSecret,
				token: session.accessToken
			})
		});
	} catch {
		/* çevrimdışı olabilir; yerel oturum yine de silinir */
	}
}
