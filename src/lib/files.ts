import { postsPerDay } from './analysis';
import type { MiniAccount } from './types';

/**
 * Saves a file. On touch devices it uses the share sheet when possible, which
 * is what users expect inside an installed app (iOS standalone apps can't
 * always download); elsewhere it falls back to a normal download.
 */
export async function saveFile(blob: Blob, filename: string): Promise<void> {
	const file = new File([blob], filename, { type: blob.type });
	const touch = matchMedia('(pointer: coarse)').matches;
	if (touch && navigator.canShare?.({ files: [file] })) {
		try {
			await navigator.share({ files: [file], title: filename });
			return;
		} catch (e) {
			if ((e as Error).name === 'AbortError') return;
			/* fall through to download */
		}
	}
	const a = document.createElement('a');
	a.href = URL.createObjectURL(blob);
	a.download = filename;
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function csvCell(value: string | number | boolean | null | undefined): string {
	const s = value === null || value === undefined ? '' : String(value);
	// Formula injection guard for spreadsheet apps.
	const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
	return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** CSV with a UTF-8 BOM so Excel opens non-ASCII names correctly. */
export function accountsToCsv(accounts: MiniAccount[], homeInstance: string): Blob {
	const header = [
		'handle',
		'display_name',
		'profile_url',
		'followers',
		'following',
		'posts',
		'posts_per_day',
		'last_post',
		'created',
		'bot',
		'locked',
		'moved_to'
	];
	const rows = accounts.map((a) =>
		[
			// user@instance without a leading @ (a leading @ is a formula trigger in spreadsheets)
			a.acct.includes('@') ? a.acct : `${a.acct}@${homeInstance}`,
			a.displayName,
			a.url,
			a.followersCount,
			a.followingCount,
			a.statusesCount,
			postsPerDay(a).toFixed(2),
			a.lastStatusAt ?? '',
			a.createdAt?.slice(0, 10) ?? '',
			a.bot,
			a.locked,
			a.movedTo?.acct ?? ''
		]
			.map(csvCell)
			.join(',')
	);
	return new Blob(['﻿' + [header.join(','), ...rows].join('\r\n')], {
		type: 'text/csv;charset=utf-8'
	});
}
