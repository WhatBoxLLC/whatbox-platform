// Serves the member web app (Expo static export) in its container. Any path that isn't a file
// gets index.html so app routes like /messages/123 work on reload.
//
// Owner/Platform Admin lives on its own WhatBox address (ADMIN_HOST, e.g. admin.whatboxdating.com):
//   - On ADMIN_HOST every page goes to /admin; member pages are never served there, and nothing is indexed.
//   - On member site domains (app.afterh.com) /admin is a plain 404 once ADMIN_HOST is set, unless
//     SITE_ADMIN=on. The deploy only sets ADMIN_HOST after that address has its certificate, so there is
//     never a moment with no working admin.
//   - The admin address shows WhatBox's own icons (public/whatbox), never the default site's.
//   - The app's default Azure address (*.azurecontainerapps.io) and localhost keep /admin as a fallback.
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const root = resolve(process.argv[2] || './dist');
const port = Number(process.argv[3] || process.env.PORT || 8080);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.webp': 'image/webp' };
const HEADERS = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()', 'Strict-Transport-Security': 'max-age=31536000',
};

const ADMIN_HOST = (process.env.ADMIN_HOST || '').trim().toLowerCase();
const SITE_ADMIN = process.env.SITE_ADMIN === 'on' || !ADMIN_HOST;
const NOT_FOUND = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page not found</title></head>'
  + '<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 16px;color:#1E2629"><h1 style="font-size:1.5rem">Page not found</h1><p><a href="/">Go to the home page</a></p></body></html>';

const hostOf = (req) => String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '');
const isAdminPath = (path) => path === '/admin' || path.startsWith('/admin/');
const isFallbackHost = (host) => !host || host === 'localhost' || /^[\d.]+$/.test(host) || host.endsWith('.azurecontainerapps.io');

function file(p) { try { const s = statSync(p); return s.isFile() ? s : null; } catch { return null; } }

createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  const url = new URL(req.url || '/', 'http://x');
  if (url.pathname === '/healthz') { res.writeHead(200, HEADERS).end('ok'); return; }
  const host = hostOf(req);
  const onAdminHost = !!ADMIN_HOST && host === ADMIN_HOST;
  const headers = onAdminHost ? { ...HEADERS, 'X-Robots-Tag': 'noindex, nofollow' } : HEADERS;
  if (onAdminHost && url.pathname === '/robots.txt') { res.writeHead(200, { ...headers, 'Content-Type': 'text/plain' }).end('User-agent: *\nDisallow: /\n'); return; }
  if (!onAdminHost && !SITE_ADMIN && isAdminPath(url.pathname) && !isFallbackHost(host)) {
    res.writeHead(404, { ...headers, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }).end(req.method === 'HEAD' ? undefined : NOT_FOUND);
    return;
  }
  // Browsers fetch /favicon.ico on their own: the admin address gets WhatBox's, never a site's.
  const path = onAdminHost && url.pathname === '/favicon.ico' ? '/whatbox/favicon.ico' : url.pathname;
  let safe;
  try { safe = decodeURIComponent(path); } catch { res.writeHead(400).end(); return; }
  let p = resolve(join(root, safe));
  if (p !== root && !p.startsWith(root + sep)) { res.writeHead(404, HEADERS).end(); return; }
  let st = file(p);
  // The admin address only shows the admin: any page that isn't a file goes to /admin.
  if (!st && onAdminHost && !isAdminPath(url.pathname)) { res.writeHead(302, { ...headers, Location: '/admin' }).end(); return; }
  if (!st) { p = join(p, 'index.html'); st = file(p); }
  if (!st) { p = join(root, 'index.html'); st = file(p); }
  if (!st) { res.writeHead(404, headers).end(); return; }
  const hashed = p.includes('/_expo/') || p.includes('/assets/');
  res.writeHead(200, { ...headers, 'Content-Type': TYPES[extname(p)] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache' });
  if (req.method === 'HEAD') { res.end(); return; }
  createReadStream(p).pipe(res);
}).listen(port, () => console.log(`member app on :${port}`));
