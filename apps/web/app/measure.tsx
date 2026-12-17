'use client';
// Page view counting and (optional) Google tags / Meta Pixel for the public pages.
//
// 1. Every page view is sent to WhatBox's own API with sendBeacon: the path and the referring site,
//    nothing else. No cookies, no local storage, no third party. This is what the admin dashboard shows.
// 2. Google Analytics / Google Ads load only if the site owner turned them on in Owner Admin AND the
//    visitor pressed "Accept" on the cookie notice. The choice is remembered on this device only.
//    These pages are public; the member app and native apps never load Google tags.
// 3. The Meta (Facebook) Pixel follows the same rules: owner turns it on, visitor accepts cookies, public
//    pages only. It sends PageView and, on a Join click, Lead. Nothing else: no advanced matching (no
//    emails or names), no custom data. On restricted sites (sensitive, niche, adult) Meta's automatic
//    events (button clicks, page metadata) are also switched off.
// 3b. The Reddit Pixel follows the same rules too. It sends PageVisit; Lead and SignUp come from the member app's Join page. Never advanced
//    matching: no email, phone, external id or device id. The Join link carries rd=1 (accepted) or rd=0 (No thanks)
//    so the member app's Join page can send PageVisit + Lead and, when sign-up finishes, one SignUp.
// 4. The site owner can switch the cookie popup off (Owner Admin → Site settings → Cookie popup). Paused:
//    the API sends no tags or Pixel at all, so nothing loads. Auto (consent="auto"): they load without asking.
// 5. The cookie choice sits in the page flow right under the header (where layout.tsx renders <Measure>), not over the
//    page, so it never covers Join free, Sign in or any other button. The header itself never moves.
// 6. Where sign-ups come from (signup-source.ts in core): the first page of the visit, the referring site's
//    name, utm_* tags and whether an ad click id was present are kept in this tab's sessionStorage (no cookie,
//    gone when the tab closes, never sent to anyone) and added to the Join / Sign in link, so the new account
//    records where its owner came from. First-party only: never shared with Google, Meta or anyone else.
// 7. Sign-ups on the health-related sites are also counted by WhatBox's server with no personal details
//    (Meta Conversions API, see the API's meta-capi.ts), whatever the visitor chooses here.
import { signupSourceFromPage, signupSourceParams, type SignupSource } from '@whatbox/core/src/signup-source';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

type Tags = { ga4Id?: string; adsId?: string; adsJoinLabel?: string; restricted: boolean };
type Pixel = { pixelId: string; restricted: boolean };
type Reddit = { pixelId: string };
const CONSENT_KEY = 'wb_cookie_choice';

declare global {
  interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; fbq?: any; _fbq?: any; rdt?: any }
}

// Stored choice: 'no', or 'yes:google,meta' listing who the visitor accepted. A plain 'yes' is from before
// the Meta Pixel existed and covers Google only, so adding a Pixel later asks once more. 'no' always sticks.
type Vendor = 'google' | 'meta' | 'reddit';
function readChoice(need: Vendor[]): 'yes' | 'no' | null {
  try {
    const v = window.localStorage.getItem(CONSENT_KEY);
    if (v === 'no') return 'no';
    if (v === 'yes' || v?.startsWith('yes:')) {
      const ok = v === 'yes' ? ['google'] : v.slice(4).split(',');
      return need.every((x) => ok.includes(x)) ? 'yes' : null;
    }
    return null;
  } catch { return null; }
}
function saveChoice(v: 'yes' | 'no', vendors: Vendor[]) {
  try { window.localStorage.setItem(CONSENT_KEY, v === 'no' ? 'no' : 'yes:' + vendors.join(',')); } catch { /* private mode: ask again next time */ }
}

let googleLoaded = false;
function loadGoogle(tags: Tags) {
  if (googleLoaded) return;
  const first = tags.ga4Id ?? tags.adsId;
  if (!first) return;
  googleLoaded = true;
  window.dataLayer = window.dataLayer ?? [];
  window.gtag = function gtag() { window.dataLayer!.push(arguments); }; // eslint-disable-line prefer-rest-params
  const g = window.gtag;
  g('consent', 'default', { ad_storage: 'granted', analytics_storage: 'granted', ad_user_data: 'granted', ad_personalization: tags.restricted ? 'denied' : 'granted' });
  g('js', new Date());
  // Sensitive and adult sites: no remarketing lists, no ad personalization, no Google signals.
  const opts = tags.restricted ? { allow_google_signals: false, allow_ad_personalization_signals: false } : {};
  if (tags.ga4Id) g('config', tags.ga4Id, opts);
  if (tags.adsId) g('config', tags.adsId, opts);
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(first);
  document.head.appendChild(s);
  // Google Ads conversion: a visitor clicks a Join link (sign-up itself happens in the member app,
  // where Google tags never run).
  if (tags.adsId && tags.adsJoinLabel) {
    document.addEventListener('click', (e) => {
      if (isJoinClick(e)) window.gtag?.('event', 'conversion', { send_to: `${tags.adsId}/${tags.adsJoinLabel}`, transport_type: 'beacon' });
    }, { capture: true });
  }
}

/** A real Join link (not the sign-in one). Sign-up itself happens in the member app, where no trackers run. */
function isJoinClick(e: Event) {
  const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  return !!a && /\/join(\?|$)/.test(a.href) && !/mode=signin/.test(a.href);
}

// ---- Where this visit started, carried into the Join link (first-party only) ----
const VISIT_KEY = 'wb_visit';
function noteVisitStart(): SignupSource | undefined {
  try {
    const kept = window.sessionStorage.getItem(VISIT_KEY);
    const here = signupSourceFromPage(window.location.href, document.referrer);
    // A new visit in the same tab from outside (another site, or new ad/utm tags) starts over.
    const fresh = !!(here.referrer || here.utm || here.adClick);
    if (kept && !fresh) return JSON.parse(kept) as SignupSource;
    window.sessionStorage.setItem(VISIT_KEY, JSON.stringify(here));
    return here;
  } catch { return undefined; }
}
let sourceHooked = false;
function hookJoinSource() {
  if (sourceHooked) return;
  sourceHooked = true;
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a || !/\/join(\?|$)/.test(a.href)) return;
    try {
      const visit = noteVisitStart();
      if (!visit) return;
      const u = new URL(a.href);
      const params = signupSourceParams({ ...visit, joinFrom: window.location.pathname });
      for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
      a.href = u.toString();
    } catch { /* leave the link */ }
  }, { capture: true });
}

let metaLoaded = false;
let metaLastPath = '';
function loadMeta(px: Pixel) {
  if (metaLoaded) return;
  metaLoaded = true;
  // Meta's standard loader, written out: queues calls until fbevents.js arrives.
  const n: any = function (...args: unknown[]) { n.callMethod ? n.callMethod.apply(n, args) : n.queue.push(args); };
  if (!window.fbq) {
    window.fbq = n; window._fbq = n;
    n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(s);
  }
  const fbq = window.fbq;
  // Restricted sites: no automatic events (they read button text and page details).
  if (px.restricted) fbq('set', 'autoConfig', false, px.pixelId);
  fbq('init', px.pixelId); // no advanced matching: never an email, phone or name
  trackMetaPage();
  document.addEventListener('click', (e) => {
    if (!isJoinClick(e)) return;
    window.fbq?.('track', 'Lead'); // no parameters, on every site
    // Tell the member app this visitor accepted Meta, so it may send one CompleteRegistration when
    // sign-up finishes (it is another address, so it can't read this page's cookie choice).
    const a = (e.target as Element).closest('a[href]') as HTMLAnchorElement;
    try { const u = new URL(a.href); u.searchParams.set('fb', '1'); a.href = u.toString(); } catch { /* leave the link */ }
  }, { capture: true });
}
/** Visitor said "No thanks": tell the member app (another address) not to load the Pixel at sign-up either. */
let optOutHooked = false;
function hookJoinOptOut() {
  if (optOutHooked) return;
  optOutHooked = true;
  document.addEventListener('click', (e) => {
    if (!isJoinClick(e)) return;
    const a = (e.target as Element).closest('a[href]') as HTMLAnchorElement;
    try { const u = new URL(a.href); u.searchParams.set('fb', '0'); u.searchParams.set('rd', '0'); a.href = u.toString(); } catch { /* leave the link */ }
  }, { capture: true });
}
let redditLoaded = false;
let redditLastPath = '';
function loadReddit(px: Reddit) {
  if (redditLoaded) return;
  redditLoaded = true;
  // Reddit's standard loader, written out: queues calls until pixel.js arrives.
  if (!window.rdt) {
    const p: any = function (...args: unknown[]) { p.sendEvent ? p.sendEvent.apply(p, args) : p.callQueue.push(args); };
    p.callQueue = [];
    window.rdt = p;
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.redditstatic.com/ads/pixel.js?pixel_id=' + encodeURIComponent(px.pixelId);
    document.head.appendChild(s);
  }
  window.rdt('init', px.pixelId); // no advanced matching: never an email, phone or id
  trackRedditPage();
  document.addEventListener('click', (e) => {
    if (!isJoinClick(e)) return;
    // Lead is sent by the Join page itself (app.<site>/join): sent here, the page change cuts the request off.
    const a = (e.target as Element).closest('a[href]') as HTMLAnchorElement;
    try { const u = new URL(a.href); u.searchParams.set('rd', '1'); a.href = u.toString(); } catch { /* leave the link */ }
  }, { capture: true });
}
function trackRedditPage() {
  if (!redditLoaded || !window.rdt) return;
  const p = window.location.pathname;
  if (p === redditLastPath) return;
  redditLastPath = p;
  window.rdt('track', 'PageVisit');
}

function trackMetaPage() {
  if (!metaLoaded || !window.fbq) return;
  const p = window.location.pathname;
  if (p === metaLastPath) return;
  metaLastPath = p;
  window.fbq('track', 'PageView');
}

export function Measure({ api, site, tags, pixel, reddit, consent }: { api: string; site: string; tags?: Tags; pixel?: Pixel; reddit?: Reddit; consent?: 'auto' }) {
  const path = usePathname();
  const [ask, setAsk] = useState(false);

  useEffect(() => { noteVisitStart(); hookJoinSource(); }, []);

  useEffect(() => {
    try {
      const body = JSON.stringify({ s: site, p: window.location.pathname, r: document.referrer });
      if (navigator.sendBeacon) navigator.sendBeacon(api + '/v1/hit', body);
      else fetch(api + '/v1/hit', { method: 'POST', body, keepalive: true, credentials: 'omit', mode: 'no-cors' }).catch(() => {});
    } catch { /* never break the page */ }
    trackMetaPage(); // later pages viewed without a full reload
    trackRedditPage();
  }, [api, site, path]);

  const any = !!(tags || pixel || reddit);
  const vendors: Vendor[] = [...(tags ? ['google' as const] : []), ...(pixel ? ['meta' as const] : []), ...(reddit ? ['reddit' as const] : [])];
  const load = () => { if (tags) loadGoogle(tags); if (pixel) loadMeta(pixel); if (reddit) loadReddit(reddit); };
  const optOut = pixel || reddit;
  useEffect(() => {
    if (!any) return;
    const c = readChoice(vendors);
    if (c === 'no') { if (optOut) hookJoinOptOut(); return; }
    if (consent === 'auto') { load(); return; } // popup off: load without asking (an earlier "No thanks" still sticks)
    if (c === 'yes') load();
    else if (c === null) setAsk(true);
  }, [tags, pixel, reddit, consent]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!any || !ask) return null;
  const choose = (v: 'yes' | 'no') => { saveChoice(v, vendors); setAsk(false); if (v === 'yes') load(); else if (optOut) hookJoinOptOut(); };
  const names = [tags && 'Google', pixel && 'Meta (Facebook)', reddit && 'Reddit'].filter(Boolean) as string[];
  const who = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
  return (
    <section className="consent" aria-label="Cookie choice" aria-live="polite">
      <div className="wrap">
        <p>
          We&apos;d like to use {who} cookies to see which pages and ads bring people here. They&apos;re only used on
          these public pages, never once you sign in.
        </p>
        <div className="consent-actions">
          <button type="button" className="btn secondary" onClick={() => choose('no')}>No thanks</button>
          <button type="button" className="btn primary" onClick={() => choose('yes')}>Accept</button>
        </div>
      </div>
    </section>
  );
}
