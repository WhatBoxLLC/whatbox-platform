'use client';
// Page view counting and (optional) Google tags for the public pages.
//
// 1. Every page view is sent to WhatBox's own API with sendBeacon: the path and the referring site,
//    nothing else. No cookies, no local storage, no third party. This is what the admin dashboard shows.
// 2. Google Analytics / Google Ads load only if the site owner turned them on in Owner Admin AND the
//    visitor pressed "Accept" on the cookie notice. The choice is remembered on this device only.
//    These pages are public; the member app and native apps never load Google tags.
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

type Tags = { ga4Id?: string; adsId?: string; adsJoinLabel?: string; restricted: boolean };
const CONSENT_KEY = 'wb_cookie_choice';

declare global {
  interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void }
}

function readChoice(): 'yes' | 'no' | null {
  try { const v = window.localStorage.getItem(CONSENT_KEY); return v === 'yes' || v === 'no' ? v : null; } catch { return null; }
}
function saveChoice(v: 'yes' | 'no') {
  try { window.localStorage.setItem(CONSENT_KEY, v); } catch { /* private mode: ask again next time */ }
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
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (a && /\/join(\?|$)/.test(a.href) && !/mode=signin/.test(a.href)) {
        window.gtag?.('event', 'conversion', { send_to: `${tags.adsId}/${tags.adsJoinLabel}`, transport_type: 'beacon' });
      }
    }, { capture: true });
  }
}

export function Measure({ api, site, tags }: { api: string; site: string; tags?: Tags }) {
  const path = usePathname();
  const [ask, setAsk] = useState(false);

  useEffect(() => {
    try {
      const body = JSON.stringify({ s: site, p: window.location.pathname, r: document.referrer });
      if (navigator.sendBeacon) navigator.sendBeacon(api + '/v1/hit', body);
      else fetch(api + '/v1/hit', { method: 'POST', body, keepalive: true, credentials: 'omit', mode: 'no-cors' }).catch(() => {});
    } catch { /* never break the page */ }
  }, [api, site, path]);

  useEffect(() => {
    if (!tags) return;
    const c = readChoice();
    if (c === 'yes') loadGoogle(tags);
    else if (c === null) setAsk(true);
  }, [tags]);

  if (!tags || !ask) return null;
  const choose = (v: 'yes' | 'no') => { saveChoice(v); setAsk(false); if (v === 'yes') loadGoogle(tags); };
  return (
    <div className="consent" role="dialog" aria-label="Cookie choice" aria-live="polite">
      <p>
        We&apos;d like to use Google cookies to see which pages and ads bring people here. They&apos;re only used on
        these public pages, never once you sign in.
      </p>
      <div className="consent-actions">
        <button type="button" className="btn secondary" onClick={() => choose('no')}>No thanks</button>
        <button type="button" className="btn primary" onClick={() => choose('yes')}>Accept</button>
      </div>
    </div>
  );
}
