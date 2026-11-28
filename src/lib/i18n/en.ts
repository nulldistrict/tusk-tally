const n = (x: number) => new Intl.NumberFormat('en-US').format(x);
const plural = (x: number, one: string, many: string) => `${n(x)} ${x === 1 ? one : many}`;

export const en = {
	appName: 'Tusk Tally',

	// Navigation
	navOverview: 'Overview',
	navLists: 'Lists',
	navHistory: 'History',
	navInteractions: 'Interactions',
	navSettings: 'Settings',
	mainMenu: 'Main menu',

	// Landing / sign-in
	landingTitle: 'Understand your Mastodon followers at a glance',
	landingLead:
		"Mutuals, people who don't follow you back, inactive and moved accounts, and how your followers change over time. Everything is calculated on your device.",
	addAccountTitle: 'Add another account',
	addAccountLead:
		'Sign in with another Mastodon account. You can switch between accounts any time.',
	instanceLabel: 'Your instance',
	instancePlaceholder: 'mastodon.social or @you@mastodon.social',
	signIn: 'Sign in with Mastodon',
	redirecting: 'Redirecting…',
	back: 'Back',
	featureReadOnly:
		'Sign-in uses read-only access. Permission to follow/unfollow is requested only when you use that feature.',
	featureLocal: 'Your token and data stay on this device. There is no server.',
	featureInstall: 'Add it to your home screen and it works like an app, even offline.',
	privacyDetails: 'Privacy details',
	errUnreachable:
		"Couldn't reach the instance. Check the address; the instance may also block browser requests (CORS).",

	// OAuth / network errors
	errInstanceEmpty: 'Please enter your instance address.',
	errInstanceInvalid: 'Enter a valid instance address (e.g. mastodon.social).',
	errAppRegistration: (detail: string) =>
		`The instance didn't complete the app registration (${detail}). It may be blocking automated requests; try again in a normal browser tab, or check that the address points to a Mastodon server.`,
	errAccessDenied: 'Authorization was denied.',
	errLoginStateMissing:
		'Sign-in information was not found. Please start again. (If you use the home-screen app, start signing in from inside the app.)',
	errStateMismatch: 'Security check (state) failed.',
	errLoginExpired: 'The sign-in request expired. Please try again.',
	errAppMissing: 'App registration not found. Please sign in again.',
	errToken: (status: number) => `Couldn't get an access token (HTTP ${status}).`,
	errSessionInvalid: 'Your session is invalid or lacks permission. Sign out and sign in again.',
	errSessionExpired: 'Your session has expired. Please sign in again.',
	errListFetch: (status: number) => `Couldn't load the list (HTTP ${status}).`,
	errProfileFetch: (status: number) => `Couldn't load your profile (HTTP ${status}).`,
	errWritePermission: 'This action needs follow permission, or your session has expired.',
	errRequest: (status: number) => `Request failed (HTTP ${status}).`,
	errImportInvalid: "This file isn't a valid export file.",
	errNotificationsPermission:
		'Reading notifications needs permission, or your session has expired.',

	// Callback
	signingIn: 'Signing in…',
	signInFailed: "Couldn't finish signing in",
	tryAgain: 'Try again',

	// Overview
	switchAccount: 'Switch account',
	shareSummary: 'Share summary',
	scanFollowers: 'Fetching followers',
	scanFollowing: 'Fetching accounts you follow',
	scanSaving: 'Saving',
	rateLimitWait: (seconds: number) =>
		`The instance's rate limit was reached. Waiting about ${n(seconds)}s…`,
	cancel: 'Cancel',
	lastScan: 'Last scan',
	noScanYet: 'No scans yet',
	firstScanHint: 'The first scan saves your follower list on this device.',
	rescan: 'Scan again',
	startScan: 'Start scan',
	offlineScan: "You're offline. Scanning needs a connection.",
	partialNote:
		'Note: the lists contain noticeably fewer accounts than your profile shows. This is usually caused by deleted, suspended, or not-yet-federated remote accounts.',
	statFollowers: 'Followers',
	statFollowing: 'Following',
	statMutuals: 'Mutuals',
	statNotFollowingBack: "Don't follow you back",
	cardFans: "Follow you, but you don't follow them",
	cardInactive: 'Inactive accounts you follow (90+ days)',
	cardMoved: 'Moved accounts you still follow',
	sinceLastScan: 'Since last scan',
	newFollowersShort: 'new followers',
	lostFollowersShort: 'unfollowed you',
	lostFollowers: 'Unfollowed you',
	newFollowers: 'New followers',
	showAll: 'Show all',
	noFollowerChanges: 'No changes in your followers.',
	changesHint: 'Scan again later to see changes. Each scan is compared with the previous one.',
	busiestTitle: 'Busiest accounts you follow',
	busiestHint: 'Average posts per day. Accounts quiet for 30+ days are excluded.',
	seeAll: 'See all',
	overTime: 'Over time',
	overTimeHint: 'The chart needs at least two scans.',
	chartHistoryLabel: 'Follower and following counts over time',
	instanceDistribution: "Your followers' instances",
	chartDistLabel: 'Followers by instance',
	other: 'Other',
	shareText: (p: {
		handle: string;
		followers: number;
		following: number;
		mutuals: number;
		gained?: number;
		lost?: number;
	}) =>
		[
			`My Mastodon account ${p.handle}:`,
			`${plural(p.followers, 'follower', 'followers')}, following ${n(p.following)}`,
			`${plural(p.mutuals, 'mutual', 'mutuals')}`,
			p.gained !== undefined ? `Since last scan: +${n(p.gained)} / −${n(p.lost ?? 0)}` : ''
		]
			.filter(Boolean)
			.join('\n'),

	// Lists
	tabNotFollowingBack: "Don't follow you back",
	tabFans: "You don't follow back",
	tabMutuals: 'Mutuals',
	tabInactive: 'Quiet for 90+ days',
	tabMoved: 'Moved accounts',
	tabBusiest: 'Most active',
	tabBots: 'Bots',
	tabProtected: 'Protected',
	tabFollowers: 'All followers',
	tabFollowing: 'All following',
	descNotFollowingBack: "Accounts you follow that don't follow you back.",
	descFans: "Accounts that follow you but you don't follow.",
	descMutuals: 'Accounts you follow each other with.',
	descInactive: "Accounts you follow that haven't posted for more than 90 days.",
	descMoved:
		"Accounts you follow that moved to a new account. You won't see their posts until you follow the new one.",
	descMovedRescan: 'Scan again to detect moved accounts (older scans lack this information).',
	descBusiest: 'Accounts you follow, by average posts per day. Quiet accounts (30+ days) excluded.',
	descBots: 'Accounts marked as bots among your followers and the accounts you follow.',
	descProtected:
		'Accounts you marked as protected are never selected for bulk unfollow. Select them to remove protection.',
	descFollowers: 'All your followers.',
	descFollowing: 'All accounts you follow.',
	searchPlaceholder: 'Search name or @handle',
	sortLabel: 'Sort',
	sortActivity: 'By last post',
	sortFollowers: 'By followers',
	sortRate: 'By posts per day',
	sortName: 'By name',
	accountCount: (x: number) => plural(x, 'account', 'accounts'),
	noAccounts: 'No accounts in this list.',
	showMore: (left: number) => `Show more (${n(left)} left)`,
	select: 'Select',
	selectAll: 'Select all',
	deselectAll: 'Deselect all',
	exportCsv: 'Export CSV',
	selectedCount: (x: number) => `${n(x)} selected`,
	actionUnfollow: 'Unfollow',
	actionProtect: 'Protect',
	actionUnprotect: 'Unprotect',
	actionMigrate: 'Follow new account',
	actionFollowBack: 'Follow back',
	clearSelection: 'Clear',
	colAccount: 'Account',
	colFollowers: 'Followers',
	colRate: 'Posts/day',
	colLastPost: 'Last post',
	selectRow: (acct: string) => `Select @${acct}`,
	selectAllInList: 'Select all in this list',
	shortcutsHint: 'Shortcuts: / search · Esc clears selection · Shift+click selects a range',
	protectedAdded: (x: number) => `${plural(x, 'account', 'accounts')} protected.`,
	protectedRemoved: (x: number) => `Protection removed from ${plural(x, 'account', 'accounts')}.`,
	needScan: 'Run a scan first to see your lists.',
	goToOverview: 'Go to overview',

	// Account row
	followersCount: (x: number) => plural(x, 'follower', 'followers'),
	perDay: (x: number) =>
		`${new Intl.NumberFormat('en-US', { maximumFractionDigits: x < 10 ? 1 : 0 }).format(x)}/day`,
	neverPosted: 'never posted',
	unknown: 'unknown',
	lockedAccount: 'Locked account',
	bot: 'bot',
	protectedBadge: 'Protected',
	movedTo: 'Moved to',
	openProfile: (acct: string) => `Open @${acct} in a new tab`,
	openProfileTitle: 'Open profile in a new tab',

	// Bulk dialog
	permTitle: 'Extra permission needed',
	permBody:
		"To change who you follow, grant follow/unfollow permission (write:follows). It can't post, delete, or read messages.",
	permBody2:
		"You'll go to your instance's approval page and come back; your selection is kept. You can remove the permission any time in Settings.",
	grant: 'Grant permission',
	confirmUnfollowTitle: (x: number) => `Unfollow ${plural(x, 'account', 'accounts')}`,
	confirmMigrateTitle: (x: number) => `Move ${plural(x, 'follow', 'follows')} to the new accounts`,
	andMore: (x: number) => `and ${n(x)} more`,
	confirmReal: 'This really happens on your Mastodon account.',
	confirmUndoNote:
		'Afterwards you can use "Undo" to follow them again; locked accounts will receive a new follow request.',
	confirmMigrateNote:
		'For each account the new account is followed first; the old one is unfollowed only if that succeeds.',
	eta: (minutes: number) => `Estimated time: about ${n(minutes)} min. Keep this screen open.`,
	runUnfollow: 'Unfollowing',
	runFollow: 'Following',
	runRefollow: 'Following again',
	runMigrate: 'Moving follows',
	progress: 'Progress',
	stop: 'Stop',
	doneUnfollow: 'Unfollow complete',
	doneFollow: 'Follow complete',
	doneRefollow: 'Undo complete',
	doneMigrate: 'Move complete',
	resUnfollowed: (x: number) => `Unfollowed ${plural(x, 'account', 'accounts')}.`,
	resRefollowed: (x: number) => `Followed ${plural(x, 'account', 'accounts')} again.`,
	resFollowed: (x: number) => `Followed ${plural(x, 'account', 'accounts')}.`,
	confirmFollowTitle: (x: number) => `Follow ${plural(x, 'account', 'accounts')}`,
	confirmFollowNote: 'Locked accounts will receive a follow request and have to approve it.',
	resMigrated: (x: number) => `Moved ${plural(x, 'follow', 'follows')} to new accounts.`,
	resRequested: (x: number) =>
		`Sent ${plural(x, 'follow request', 'follow requests')} to locked accounts.`,
	resFailed: (x: number) => `Failed for ${plural(x, 'account', 'accounts')}.`,
	resStopped: (x: number) => `Stopped; ${plural(x, 'account was', 'accounts were')} not touched.`,
	undo: 'Undo',
	close: 'Close',
	done: 'Done',

	// History
	historyTitle: 'History',
	historyHint: 'Pick two scans to compare.',
	compareFrom: 'From',
	compareTo: 'To',
	gainedFollowers: 'New followers',
	lostFollowersHistory: 'Unfollowed you',
	startedFollowing: 'You started following',
	stoppedFollowing: 'You stopped following',
	noDifferences: 'No differences between these scans.',
	needTwoScans: 'You need at least two scans to compare. Scan again later.',
	allScans: 'All scans',
	scanSummary: (followers: number, following: number) =>
		`${plural(followers, 'follower', 'followers')} · following ${n(following)}`,
	deleteScan: 'Delete scan',
	confirmDeleteScan: 'Delete this scan from this device? This cannot be undone.',
	sameScan: 'Pick two different scans.',

	// Settings
	settingsTitle: 'Settings',
	language: 'Language',
	accounts: 'Accounts',
	currentAccount: 'Current',
	switchTo: 'Switch',
	addAccount: 'Add account',
	removeAccount: 'Sign out',
	confirmRemoveAccount: (handle: string) =>
		`Sign out of ${handle}? Its scan history stays on this device.`,
	permissions: 'Permissions',
	permProfile: 'profile and follow lists',
	permNotifications: 'notifications',
	permFollows: 'follow/unfollow',
	removeFollowPermission: 'Remove follow/unfollow permission',
	removeNotificationsPermission: 'Remove notification access',
	scansOnDevice: (x: number) => `${plural(x, 'scan', 'scans')} saved on this device.`,
	protectedOnDevice: (x: number) => `${plural(x, 'protected account', 'protected accounts')}.`,
	notPersisted:
		"Your browser didn't grant persistent storage; data may be removed if the app isn't used for a long time. Consider making a backup.",
	appSection: 'App',
	installApp: 'Install app',
	installHint: 'Open it from your home screen like a regular app. It works offline too.',
	installedNote: 'Running as an installed app.',
	iosInstall: 'Tap Share, then "Add to Home Screen".',
	firefoxAndroidInstall: 'In the Firefox menu (⋮), tap "Add app to Home screen".',
	firefoxDesktopInstall:
		"Firefox on desktop can't install web apps. Keep using it in a tab (you can pin the tab), or install it from Chrome or Edge.",
	keepData: 'Keep data on this device',
	installUnavailable:
		'Use your browser menu ("Install app" or "Add to Home Screen") to install it.',
	backup: 'Backup',
	backupHint:
		'Download or restore your scan history and protected accounts as a JSON file. Your token is never included.',
	exportJson: 'Export',
	importJson: 'Import',
	imported: (x: number) => `Imported ${plural(x, 'scan', 'scans')}.`,
	dataSection: 'Session and data',
	logoutKeep: 'Sign out (keep history)',
	clearHistory: 'Delete scan history',
	logoutWipe: 'Sign out and delete all data',
	revokeNote: 'Signing out also revokes the access token on your instance.',
	confirmClearHistory:
		"All scan history for this account will be deleted from this device. This can't be undone. Continue?",
	confirmLogoutWipe:
		'You will be signed out and all data for this account will be deleted from this device. Continue?',
	historyCleared: 'Scan history deleted.',
	privacy: 'Privacy',

	// App chrome
	updateReady: 'A new version is ready.',
	update: 'Update',
	later: 'Later',
	offlineReady: 'The app now works offline too.',
	offlineBanner: "You're offline. Showing data saved on this device.",
	installBannerTitle: 'Install Tusk Tally',
	installBannerBody: 'Open it from your home screen like an app, even offline.',
	install: 'Install',
	notNow: 'Not now',

	// Interactions
	interactionsTitle: 'Interactions',
	interactionsLead: 'Who favourites, boosts, and replies to you, based on your notifications.',
	notifPermTitle: 'Notification access needed',
	notifPermBody:
		"Interactions are read from your notifications, so this needs read access to them (read:notifications). It can't post or change anything. Only totals per account and per day are saved on this device.",
	grantAccess: 'Grant access',
	period: 'Period',
	periodDays: (d: number) => `Last ${n(d)} days`,
	analyze: 'Analyze',
	analyzeAgain: 'Analyze again',
	analyzing: 'Reading notifications',
	analyzingProgress: (count: number, date: string) =>
		`${plural(count, 'interaction', 'interactions')} so far · back to ${date}`,
	lastAnalysis: (date: string, days: number) => `Last analysis: ${date} · last ${n(days)} days`,
	noAnalysisYet: 'No analysis yet. Pick a period and analyze.',
	offlineAnalyze: "You're offline. Analyzing needs a connection.",
	truncatedNote: (date: string) =>
		`Your instance only had notifications back to ${date}, so older interactions aren't included.`,
	filteredNote:
		"Notifications your instance filters (for example from people you don't follow, if you set that up) are not included.",
	kpiInteractions: 'Interactions',
	kpiPeople: 'People',
	kpiFavourites: 'Favourites',
	kpiBoosts: 'Boosts',
	kpiMentions: 'Replies & mentions',
	dailyTitle: 'Interactions per day',
	chartDailyLabel: 'Favourites, boosts, and mentions per day',
	networkTitle: 'Who interacts with you',
	networkHint: 'Top accounts; bigger circles and thicker lines mean more interactions.',
	chartNetworkLabel: 'Network of the accounts that interact with you most',
	you: 'You',
	relMutual: 'Mutual',
	relFollower: 'Follows you',
	relFollowing: 'You follow',
	relNone: 'Not connected',
	topInteractors: 'Most interactions',
	interactionsCount: (x: number) => plural(x, 'interaction', 'interactions'),
	silentTitle: 'Silent followers',
	silentHint: (days: number) =>
		`Followers who didn't favourite, boost, or mention you in the last ${n(days)} days.`,
	silentNeedScan: 'Scan your followers on the overview to see silent followers.',
	noInteractions: 'No interactions in this period.'
};

export type Messages = typeof en;
