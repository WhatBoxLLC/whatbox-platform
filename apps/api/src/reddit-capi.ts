// Reddit Conversions API (v3): WhatBox's server tells a site's Reddit Pixel that a sign-up finished, so every
// sign-up is counted whatever the visitor chose in the cookie popup. The event (core analytics.ts
// anonymousRedditSignup) has no email, phone, IP, browser details, click id or member id.
//
// Access tokens (Reddit Ads → Events Manager → Conversions API → Generate access token) come from Key Vault via
// the REDDIT_CAPI_JSON secret: {"site_afterh":"<token>","*":"<one token for all>"}.
import type { RedditConversionSender, RedditServerEvent } from '@whatbox/core';
import { config } from './config';

const TIMEOUT_MS = 10_000;

export class RedditConversions implements RedditConversionSender {
  constructor(private tokens: Record<string, string>) {}

  private token(siteId: string) { return this.tokens[siteId] || this.tokens['*'] || ''; }

  ready(siteId: string) { return !!this.token(siteId); }

  async send(siteId: string, pixelId: string, events: RedditServerEvent[]) {
    const token = this.token(siteId);
    if (!token) throw new Error('no access token for this site');
    const res = await fetch(`https://ads-api.reddit.com/api/v3/pixels/${encodeURIComponent(pixelId)}/conversion_events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'User-Agent': 'WhatBox/1.0' },
      body: JSON.stringify({ data: { events } }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await res.text().catch(() => '');
    if (!res.ok) throw new Error(`${res.status} ${text}`.trim().slice(0, 300));
    return { received: events.length };
  }
}

/**
 * Reads REDDIT_CAPI_JSON. Forgiving, because it is pasted by hand into a GitHub secret:
 *  - {"site_afterh":"<token>"} as documented; "afterh" works as a key too (site_ is added);
 *  - a bare token (not JSON) is used for every site, as "*";
 *  - a leading "Bearer " is dropped.
 */
export function parseRedditTokens(raw: string): Record<string, string> {
  const clean = (v: string) => v.trim().replace(/^bearer\s+/i, '').trim();
  const text = (raw ?? '').trim();
  if (!text || text === '{}') return {};
  let obj: unknown;
  if (text.startsWith('{')) {
    try { obj = JSON.parse(text); } catch { console.warn('REDDIT_CAPI_JSON starts with { but is not valid JSON; Reddit sign-up counts are off'); return {}; }
  } else {
    obj = { '*': text.replace(/^"|"$/g, '') };
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (typeof v !== 'string' || !clean(v)) continue;
    const key = k.trim();
    out[key === '*' || key.startsWith('site_') ? key : 'site_' + key] = clean(v);
  }
  return out;
}

export function createRedditConversions(): { redditConversions?: RedditConversionSender } {
  const tokens = parseRedditTokens(config.redditCapiJson);
  console.log(`Reddit Conversions API tokens for: ${Object.keys(tokens).join(', ') || 'none'}`);
  return Object.keys(tokens).length ? { redditConversions: new RedditConversions(tokens) } : {};
}
