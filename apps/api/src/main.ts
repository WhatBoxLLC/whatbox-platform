import 'reflect-metadata';
import { cleanDeliveryDetail } from '@whatbox/core';
import { NestFactory } from '@nestjs/core';
import { json, text, type NextFunction, type Request as ExpressRequest, type Response as ExpressResponse } from 'express';
import { buildModule, ErrorFilter } from './app';
import { config } from './config';
import { createPlatform } from './db';
import { LocalPhotoStore } from './photos';
import { startCleanup, startMailer } from './cleanup';
import { parseDeliveryEvents } from './notify';
import { timingSafeEqual } from 'node:crypto';

async function main() {
  const { platform, photos, events, control } = createPlatform({ ipIntel: true });
  const app = await NestFactory.create(buildModule(platform), { bodyParser: false, logger: ['error', 'warn', 'log'] });
  app.use(json({
    limit: config.photoStore === 'inline' ? '8mb' : '256kb',
    // ID vendors sign the exact bytes they send, so keep them for those webhooks only.
    verify: (req, _res, buf) => { if ((req as { url?: string }).url?.startsWith('/v1/idv/')) (req as { rawBody?: string }).rawBody = buf.toString('utf8'); },
  }));
  app.useGlobalFilters(new ErrorFilter());
  // Browsers may call from the configured origins, or from https://<site domain> / https://app.<site domain>.
  const corsCache = new Map<string, { ok: boolean; at: number }>();
  const originAllowed = async (origin: string) => {
    if (config.corsOrigins.includes(origin)) return true;
    const hit = corsCache.get(origin);
    if (hit && Date.now() - hit.at < 60_000) return hit.ok;
    let ok = false;
    try {
      const u = new URL(origin);
      const host = u.hostname.replace(/^(app|www)\./, '');
      ok = u.protocol === 'https:' && !u.port && !!(await control.findSite(host))?.domains.includes(host);
    } catch { ok = false; }
    if (corsCache.size > 1000) corsCache.clear();
    corsCache.set(origin, { ok, at: Date.now() });
    return ok;
  };
  app.enableCors({
    origin: (origin: string | undefined, cb: (err: Error | null, allow?: boolean) => void) => { if (!origin) return cb(null, false); originAllowed(origin).then((ok) => cb(null, ok), () => cb(null, false)); },
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Site', 'X-Client-Platform'],
  });
  const http = app.getHttpAdapter().getInstance() as import('express').Express;
  // Only the load balancer's hop is trusted, so clients can't fake their IP for rate limits.
  http.set('trust proxy', config.trustProxyHops);
  http.disable('x-powered-by');
  http.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Cross-Origin-Resource-Policy': 'same-site',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
      'Content-Security-Policy': req.path.startsWith('/dev/') ? "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'" : "default-src 'none'; frame-ancestors 'none'",
    });
    if (req.secure) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    // Member data must never sit in a shared cache.
    if (req.path.startsWith('/v1/')) res.set('Cache-Control', 'no-store');
    next();
  });
  // Liveness for Azure Container Apps probes: the process is up and the control database answers.
  http.get('/healthz', async (_req, res) => {
    try { await control.listSites(); res.json({ ok: true }); } catch { res.status(503).json({ ok: false }); }
  });
  // Public page views from the site's own pages (navigator.sendBeacon, text/plain, so no CORS preflight
  // and no cookies). The site comes from the page's Origin; on addresses that aren't a site domain
  // (local dev, the default Azure address) the page names its site. Always answers 204.
  http.post('/v1/hit', text({ type: () => true, limit: '2kb' }), async (req, res) => {
    res.status(204).end();
    try {
      const b = JSON.parse(typeof req.body === 'string' ? req.body : '{}') as { s?: unknown; p?: unknown; r?: unknown };
      let site = null;
      const origin = req.headers.origin;
      if (origin) {
        try {
          const host = new URL(origin).hostname.replace(/^www\./, '');
          const found = await control.findSite(host);
          if (found?.domains.includes(host)) site = found;
        } catch { /* not a URL */ }
      }
      if (!site && typeof b.s === 'string' && /^[a-z][a-z0-9]{1,29}$/.test(b.s)) site = await control.findSite(b.s);
      if (!site || site.status === 'suspended') return;
      await platform.recordPageView(site, { path: b.p, referrer: b.r, ip: req.ip, userAgent: req.headers['user-agent'] });
    } catch { /* counting must never break a page */ }
  });
  // Azure Event Grid: delivery reports for every email (bounces). The URL carries a shared key.
  http.post('/v1/hooks/email-events', json({ limit: '1mb', type: () => true }), async (req, res) => {
    const key = String(req.query.key ?? '');
    const want = config.mailEventsKey;
    if (!want || key.length !== want.length || !timingSafeEqual(Buffer.from(key), Buffer.from(want))) { res.status(404).end(); return; }
    const { validationCode, reports } = parseDeliveryEvents(req.body);
    if (validationCode) { res.json({ validationResponse: validationCode }); return; }
    try {
      for (const r of reports) {
        const { handled } = await platform.handleMailDelivery(r);
        // Why an email didn't arrive, in the API log too: mail domain and the server's words, never the address.
        if (r.status.toLowerCase() !== 'delivered') console.log(`[mail] ${r.status} @${r.domain ?? '?'} id=${r.messageId}${handled ? '' : ' (not matched)'}: ${cleanDeliveryDetail(r.detail) ?? 'no reason given'}`);
      }
      res.status(200).json({ ok: true });
    } catch (e) {
      console.error('[mail] delivery report failed', (e as Error).message);
      res.status(500).end(); // Event Grid retries
    }
  });
  // One-click unsubscribe (RFC 8058) from the inbox's own button: POST, no sign-in, no body needed.
  // A plain GET (a link scanner or a click) only goes to the confirmation page, which asks first.
  http.post('/v1/unsubscribe/:site', async (req, res) => {
    try {
      const site = await platform.resolveSite(req.params.site, { allowSuspended: true });
      await platform.unsubscribe(site, String(req.query.m ?? ''), String(req.query.t ?? ''));
      res.status(200).json({ ok: true });
    } catch { res.status(400).json({ ok: false }); }
  });
  // An event's calendar file for Apple Calendar (and Outlook on a computer). The link is signed for one
  // member and one event, since a calendar app can't send the member's sign-in.
  http.get('/v1/calendar/:site/:file', async (req, res) => {
    try {
      const m = /^([A-Za-z0-9_-]+)\.ics$/.exec(req.params.file);
      if (!m) throw new Error('bad');
      const site = await platform.resolveSite(req.params.site);
      const f = await platform.eventCalendarFile(site, m[1], String(req.query.m ?? ''), String(req.query.t ?? ''));
      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      res.setHeader('Content-Disposition', `inline; filename="${f.name}.ics"`);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Robots-Tag', 'noindex');
      res.status(200).send(f.ics);
    } catch { res.status(404).type('text/plain').send('This calendar link is not valid any more. Open the event on the site and add it again.'); }
  });
  // Live events (server-sent events). Clients connect with their normal session header.
  // It lives at /v1/live. /v1/events is the site's events list (EventsController); older apps still open the
  // stream there, so a request that asks for text/event-stream on /v1/events is a stream and anything else
  // falls through to the list. (Before this, the stream answered every GET /v1/events and the Events page
  // never finished loading.)
  const live = async (req: ExpressRequest, res: ExpressResponse, next: NextFunction) => {
    if (req.path === '/v1/events' && !String(req.headers.accept ?? '').includes('text/event-stream')) { next(); return; }
    let site, ctx;
    try {
      site = await platform.resolveSite((req.headers['x-site'] as string) || req.hostname);
      const auth = req.headers.authorization;
      ctx = await platform.memberCtx(site, auth?.startsWith('Bearer ') ? auth.slice(7) : undefined, 'web');
      await events.ensureListening(site);
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status === 401 || status === 403 || status === 404) res.status(status).json({ code: 'signed_out', message: 'Please sign in.' });
      // A brief server or database problem: the app retries. (It stops for good on a 401.)
      else res.status(503).json({ code: 'unavailable', message: 'Please try again.' });
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write(': connected\n\n');
    const token = req.headers.authorization!.slice(7);
    const off = events.hub.subscribe(site.id, ctx.me.id, (ev) => res.write(`data: ${JSON.stringify(ev)}\n\n`));
    const beat = setInterval(() => res.write(': hb\n\n'), 25_000);
    // Close streams whose session was signed out, deleted or suspended.
    const check = setInterval(async () => {
      try { await platform.memberCtx(site, token, 'web'); } catch { res.end(); }
    }, 5 * 60_000);
    req.on('close', () => { off(); clearInterval(beat); clearInterval(check); });
  };
  http.get('/v1/live', live);
  http.get('/v1/events', live);

  if (photos instanceof LocalPhotoStore) {
    // Dev only: serves signed photo URLs from disk. In Azure, browsers fetch from Blob storage directly.
    http.get('/files/:slug/:member/:photo', async (req, res) => {
      const { slug, member, photo } = req.params;
      const buf = await photos.read(slug, `${member}/${photo}`, Number(req.query.e), String(req.query.s ?? ''));
      if (!buf) { res.status(404).end(); return; }
      res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' }).send(buf);
    });
  }
  if (config.paymentsStub && process.env.NODE_ENV !== 'production') {
    // Dev only: stands in for the processor's approval page.
    http.get('/dev/checkout', (req, res) => {
      const q = req.query as Record<string, string>;
      const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
      const js = (v: unknown) => JSON.stringify(String(v ?? '')).replace(/</g, '\\u003c');
      const back = /^(https?:|[a-z]+:\/\/)/.test(String(q.return ?? '')) && !/^javascript:/i.test(String(q.return)) ? String(q.return) : '/';
      res.set('Content-Type', 'text/html').send(`<!doctype html><meta name="viewport" content="width=device-width">
<title>Test checkout</title><body style="font:16px system-ui;max-width:420px;margin:40px auto;padding:0 16px">
<h1>Test checkout</h1><p>No money moves. This page stands in for PayPal in local development.</p>
<p>Plan: <b>${esc(q.tier)}</b></p>
<button id="ok" style="font-size:16px;padding:10px 18px">Approve</button> <a href="${esc(back)}">Cancel</a>
<script>document.getElementById('ok').onclick=async()=>{await fetch('/v1/webhooks/stub/'+encodeURIComponent(${js(q.site)}),{method:'POST',headers:{'Content-Type':'application/json'},
body:JSON.stringify({ref:${js(q.ref)},sub:${js(q.sub)},status:'active',periodEnd:new Date(Date.now()+30*864e5).toISOString()})});location.href=${js(back)};}</script>`);
    });
  }
  if (config.idVerifyStub && process.env.NODE_ENV !== 'production') {
    // Dev only: stands in for the ID vendor's page (photo of an ID, then a selfie).
    http.get('/dev/id-check', (req, res) => {
      const q = req.query as Record<string, string>;
      const js = (v: unknown) => JSON.stringify(String(v ?? '')).replace(/</g, '\\u003c');
      const back = /^https?:/.test(String(q.return ?? '')) ? String(q.return) : '/';
      res.set('Content-Type', 'text/html').send(`<!doctype html><meta name="viewport" content="width=device-width">
<title>Test ID check</title><body style="font:16px system-ui;max-width:420px;margin:40px auto;padding:0 16px">
<h1>Test ID check</h1><p>No ID is needed. This page stands in for the ID vendor in local development.</p>
<p><button data-o="verified" style="font-size:16px;padding:10px 18px">Approve</button> <button data-o="declined" style="font-size:16px;padding:10px 18px">Decline</button> <button data-o="review" style="font-size:16px;padding:10px 18px">Send to review</button></p>
<script>document.querySelectorAll('button').forEach(b=>b.onclick=async()=>{await fetch('/v1/idv/stub',{method:'POST',headers:{'Content-Type':'application/json'},
body:JSON.stringify({session:${js(q.session)},ref:${js(q.ref)},outcome:b.dataset.o})});location.href=${js(back)};});</script>`);
    });
  }
  if (config.cleanupMinutes > 0) startCleanup(platform, config.cleanupMinutes);
  if (config.mailTickSeconds > 0) startMailer(platform, config.mailTickSeconds);
  await app.listen(config.port);
  console.log(`WhatBox API listening on :${config.port}`);
}
main();
