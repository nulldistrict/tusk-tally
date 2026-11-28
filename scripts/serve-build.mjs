// Minimal static server for the built app (clean URLs like Cloudflare Pages).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = process.argv[2];
const port = Number(process.argv[3] ?? 5190);
const types = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.json': 'application/json',
	'.webmanifest': 'application/manifest+json',
	'.png': 'image/png',
	'.svg': 'image/svg+xml',
	'.txt': 'text/plain'
};

async function resolveFile(pathname) {
	const clean = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
	const candidates = clean.endsWith('/')
		? [join(root, clean, 'index.html')]
		: [join(root, clean), join(root, clean + '.html')];
	for (const c of candidates) {
		try {
			if ((await stat(c)).isFile()) return c;
		} catch {
			/* next */
		}
	}
	return null;
}

createServer(async (req, res) => {
	const url = new URL(req.url, 'http://x');
	const file = await resolveFile(url.pathname);
	if (!file) {
		res.writeHead(404).end('not found');
		return;
	}
	res.writeHead(200, {
		'Content-Type': types[extname(file)] ?? 'application/octet-stream',
		'Cache-Control': 'no-cache'
	});
	res.end(await readFile(file));
}).listen(port, () => console.log(`serving ${root} on http://localhost:${port}`));
