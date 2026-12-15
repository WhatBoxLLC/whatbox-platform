// Meta Conversions API: WhatBox's server tells a site's Pixel that a sign-up finished. Used on the health-related
// sites (AfterH, HFriends, DateALittle) so sign-ups are counted for everyone without anything that identifies a
// person: the event (core analytics.ts anonymousSignupEvent) has no email, phone, IP, browser details or member id.
//
// Access tokens (Events Manager → the Pixel → Settings → Conversions API → Generate access token) come from Key
// Vault via the META_CAPI_JSON secret: {"site_afterh":"EAA...","site_hfriends":"EAA...","*":"<one token for all>"}.
import type { ConversionSender, MetaServerEvent } from '@whatbox/core';
import { config } from './config';

const TIMEOUT_MS = 10_000;

export class MetaConversions implements ConversionSender {
  constructor(private tokens: Record<string, string>, private version = config.metaGraphVersion) {}

  private token(siteId: string) { return this.tokens[siteId] || this.tokens['*'] || ''; }

  ready(siteId: string) { return !!this.token(siteId); }

  async send(siteId: string, pixelId: string, events: MetaServerEvent[], testCode?: string) {
    const token = this.token(siteId);
    if (!token) throw new Error('no access token for this site');
    const res = await fetch(`https://graph.facebook.com/${this.version}/${encodeURIComponent(pixelId)}/events`, {
      method: 'POST',
      // The token goes in the body, never the URL, so it can't end up in a proxy or access log.
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: events, access_token: token, ...(testCode ? { test_event_code: testCode } : {}) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = (await res.json().catch(() => ({}))) as { events_received?: number; error?: { message?: string } };
    if (!res.ok) throw new Error(`${res.status} ${body.error?.message ?? ''}`.trim().slice(0, 300));
    return { received: body.events_received ?? 0 };
  }
}

export function createConversions(): { conversions?: ConversionSender } {
  let tokens: Record<string, string> = {};
  try { tokens = config.metaCapiJson ? JSON.parse(config.metaCapiJson) : {}; } catch { console.warn('META_CAPI_JSON is not valid JSON; Meta sign-up counts are off'); }
  tokens = Object.fromEntries(Object.entries(tokens).filter(([, v]) => typeof v === 'string' && v.trim()).map(([k, v]) => [k, v.trim()]));
  return Object.keys(tokens).length ? { conversions: new MetaConversions(tokens) } : {};
}
