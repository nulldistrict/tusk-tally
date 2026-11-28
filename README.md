# Tusk Tally

A mobile-first PWA that analyzes your Mastodon followers. It runs entirely on your device: there is no server, and your token and data are stored only in the browser (IndexedDB). Installed to the home screen, it behaves like a native app and also works offline.

English is the default language; Turkish is available in Settings.

Tusk Tally is an independent project. It is not affiliated with or endorsed by Mastodon gGmbH; "Mastodon" is used only to describe what the app works with.

## Features

- **Sign in with any Mastodon instance**: dynamic app registration + PKCE, read-only (`read:accounts`) by default; extra scopes are requested per feature and can be removed in Settings
- **Scans** of followers and following with rate-limit handling, progress, cancel, and screen wake lock
- **Lists**: mutuals, don't follow back, fans, inactive (90+ days), bots, plus:
  - **Moved accounts**: accounts you follow that moved to a new account, with one-step "follow the new account, then unfollow the old one"
  - **Busiest accounts**: average posts per day, so you can see who fills your timeline
  - **Protected accounts**: mark accounts that must never be bulk-unfollowed; "Select all" skips them
- **Bulk unfollow** with confirmation, progress, and undo. `write:follows` is requested only when you first use a feature that changes who you follow, and can be dropped again in Settings.
- **CSV export** of any list (opens the share sheet on phones)
- **History**: compare any two scans (new/lost followers, started/stopped following) and delete individual scans
- **Interactions**: favourites, boosts, and mentions per day, a network graph of who interacts with you most, top interactors, and silent followers. Reads notifications with `read:notifications`, requested only when the page is first used; only per-account and per-day totals are stored
- **Multiple accounts**: switch from the overview header or Settings
- **Backup**: JSON export/import of scan history and protected accounts (tokens are never exported)
- **App-like PWA**: install prompt (plus iOS instructions), offline start, update notice, app shortcuts, page transitions, safe-area aware layout, offline banner
- Strict CSP and security headers, no third-party scripts

## Tech stack

SvelteKit 3 (Svelte 5 runes) · TypeScript · masto.js · Dexie (IndexedDB) · ECharts (lazy-loaded) · Tailwind CSS 4 · @vite-pwa/sveltekit · Cloudflare (Workers static assets)

## Development

```bash
npm install
npm run dev
```

Opens at `http://localhost:5173`. Mastodon accepts `localhost` redirect URIs, so signing in works locally.

```bash
npm run check   # type check
npm run lint    # prettier + eslint
npm run build   # production build (.svelte-kit/cloudflare)
```

The service worker only runs in the production build. To try the installed-app and offline behavior locally:

```bash
npm run build && npm run serve:build   # http://localhost:4173
```

Alternatively `npm run preview` runs it with `wrangler dev` (needs the `workerd` install script approved):

```bash
npm install-scripts approve workerd && npm rebuild workerd
```

## Deploying to Cloudflare

Tusk Tally is deployed as **Cloudflare Workers static assets** (Cloudflare's successor to Pages). Every page is prerendered, so no Worker code runs: the app is served purely as static files, with the security headers from `_headers`.

**From the command line:**

```bash
npx wrangler login
npm run deploy
```

`npm run deploy` builds the app and runs `wrangler deploy`; the project name and settings come from `wrangler.jsonc`. The first deploy may ask you to pick a `workers.dev` subdomain. The app is then available at `https://tusk-tally.<your-subdomain>.workers.dev`.

**With Git (automatic deploys on push):** in the Cloudflare dashboard choose _Workers & Pages → Create → Workers → Import a repository_ and select this repository:

| Setting              | Value                 |
| -------------------- | --------------------- |
| Build command        | `npm run build`       |
| Deploy command       | `npx wrangler deploy` |
| Environment variable | `NODE_VERSION=24`     |

SvelteKit 3 needs Node 22.17 or newer, so set `NODE_VERSION` if the build image defaults to an older version.

## Project structure

```
src/lib/
  i18n/                       en (default) and tr dictionaries, locale store, Intl formatting
  mastodon/oauth.ts           OAuth: instance normalization, app registration, PKCE, scopes, revoke
  mastodon/fetch-accounts.ts  Paginated list fetching, Link headers, rate-limit waits
  mastodon/follows.ts         Follow/unfollow requests
  mastodon/notifications.ts   Interaction analysis from notifications (aggregated, not stored)
  analysis.ts                 Pure analysis functions (relations, diff, inactive, moved, posts/day)
  files.ts                    CSV export and share-sheet-aware file saving
  db.ts                       Dexie schema (sessions, apps, snapshots, protected), backup
  state/                      Rune-based stores (session, scan, snapshots, bulk, protected, app shell)
  components/                 AccountRow, BulkDialog, Sheet, AccountSwitcher, InstallCard, Chart, …
src/routes/                   /, /callback, /dashboard, /lists, /interactions, /history, /settings, /privacy
assets/                       Icon source (Noto Emoji SVG); `scripts/make-icons.py` renders static/icons
_headers                      Cloudflare security headers
```

## License

Copyright (C) 2026 Tusk Tally contributors

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 2 of the License, or (at your option) any later version.

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the [GNU General Public License](LICENSE) for more details.

Third-party dependencies keep their own licenses (MIT, BSD-3-Clause and Apache-2.0, among others).

The app icon uses the 🦣 emoji from [Noto Emoji](https://github.com/googlefonts/noto-emoji) by Google (SIL Open Font License 1.1); see [assets/README.md](assets/README.md).
