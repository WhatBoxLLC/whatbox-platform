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

export function createRedditConversions(): { redditConversions?: RedditConversionSender } {
  let tokens: Record<string, string> = {};
  try { tokens = config.redditCapiJson ? JSON.parse(config.redditCapiJson) : {}; } catch { console.warn('REDDIT_CAPI_JSON is not valid JSON; Reddit sign-up counts are off'); }
  tokens = Object.fromEntries(Object.entries(tokens).filter(([, v]) => typeof v === 'string' && v.trim()).map(([k, v]) => [k, v.trim()]));
  return Object.keys(tokens).length ? { redditConversions: new RedditConversions(tokens) } : {};
}
