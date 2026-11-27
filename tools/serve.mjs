// Serves the built site (out/) locally: npm start  →  http://localhost:3000
import { createServer } from 'node:http'; import { readFile, stat } from 'node:fs/promises'; import { extname, join } from 'node:path';
const ROOT = process.argv[2], PORT = +process.argv[3] || 4300;
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
createServer(async (req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); let f = join(ROOT, p);
  try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); res.writeHead(200, { 'content-type': T[extname(f)] || 'application/octet-stream' }); res.end(await readFile(f)); }
  catch { try { res.writeHead(404, { 'content-type': 'text/html' }); res.end(await readFile(join(ROOT, '404.html'))); } catch { res.end('404'); } } }).listen(PORT, () => console.log('serving', ROOT, PORT));
