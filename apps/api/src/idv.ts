// ID verification vendors (the "ID verified" badge; see packages/core/src/id-check.ts).
// One WhatBox account per vendor serves every site; the site is carried in the session's reference.
//   ID_VERIFY_JSON={"didit":{"apiKey":"...","workflowId":"...","webhookSecret":"..."},
//                   "stripe":{"secretKey":"rk_live_...","webhookSecret":"whsec_..."}}
// Webhook addresses to set in each vendor's console: <PUBLIC_API_URL>/v1/idv/didit and /v1/idv/stripe.
// The member photographs their ID and takes a selfie on the vendor's own page. WhatBox never receives
// the images; it keeps the outcome and asks the vendor to delete the session once decided.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { StubIdVerifier, type IdResult, type IdVerifier, type Site } from '@whatbox/core';
import { config } from './config';

const sameHex = (a: string, b: string) => a.length === b.length && /^[0-9a-f]+$/i.test(a) && timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
const hmac = (secret: string, data: string) => createHmac('sha256', secret).update(data, 'utf8').digest('hex');
const h = (headers: Record<string, string | undefined>, name: string) => headers[name.toLowerCase()] ?? headers[name];

/** Year from "YYYY-MM-DD" (or a Stripe {year} object). */
function yearOf(v: unknown): number | undefined {
  if (v && typeof v === 'object' && 'year' in v) return Number((v as { year: unknown }).year) || undefined;
  const m = /^(\d{4})-\d{2}-\d{2}/.exec(String(v ?? ''));
  return m ? Number(m[1]) : undefined;
}

/** Python's json.dumps(sort_keys=True, separators=(',', ':'), ensure_ascii=False), which Didit signs as X-Signature-V2. */
export function sortedJson(v: unknown): string {
  if (Array.isArray(v)) return '[' + v.map(sortedJson).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + sortedJson((v as Record<string, unknown>)[k])).join(',') + '}';
  return JSON.stringify(v ?? null);
}

// ---------- Didit (default: about $0.33 for ID + liveness + face match, no monthly fee) ----------

interface DiditCreds { apiKey: string; workflowId: string; webhookSecret: string; base?: string }
const DIDIT_OUTCOME: Record<string, IdResult['outcome']> = {
  Approved: 'verified', Declined: 'declined', 'In Review': 'review', Expired: 'expired', Abandoned: 'expired',
};

export class DiditVerifier implements IdVerifier {
  readonly provider = 'didit' as const;
  constructor(private c: DiditCreds, private fetchFn: typeof fetch = fetch, private nowMs: () => number = Date.now) {}
  private get base() { return (this.c.base ?? 'https://verification.didit.me').replace(/\/$/, ''); }

  async start(_site: Site, a: { ref: string; returnUrl: string }) {
    const res = await this.fetchFn(this.base + '/v3/session/', {
      method: 'POST',
      headers: { 'x-api-key': this.c.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ workflow_id: this.c.workflowId, vendor_data: a.ref, callback: a.returnUrl }),
    });
    if (!res.ok) throw new Error('Didit session failed: ' + res.status);
    const j = (await res.json()) as { session_id?: string; url?: string };
    if (!j.session_id || !j.url) throw new Error('Didit returned no session');
    return { url: j.url, sessionRef: j.session_id };
  }

  async parseWebhook(headers: Record<string, string | undefined>, body: unknown, raw: string): Promise<IdResult | null> {
    const ts = Number(h(headers, 'x-timestamp'));
    if (!Number.isFinite(ts) || Math.abs(this.nowMs() / 1000 - ts) > 300) return null;
    const raws = h(headers, 'x-signature'), v2 = h(headers, 'x-signature-v2');
    const ok = (!!raws && !!raw && sameHex(raws, hmac(this.c.webhookSecret, raw)))
      || (!!v2 && sameHex(v2, hmac(this.c.webhookSecret, sortedJson(body))));
    if (!ok) return null;
    const b = body as { event_id?: string; webhook_type?: string; session_id?: string; status?: string; vendor_data?: string; timestamp?: number; decision?: Record<string, unknown> };
    if (!b?.session_id || (b.webhook_type && b.webhook_type !== 'status.updated')) return null;
    const outcome = DIDIT_OUTCOME[b.status ?? ''] ?? 'open';
    const d = b.decision ?? {};
    const idv = (d.id_verification ?? (Array.isArray(d.id_verifications) ? d.id_verifications[0] : undefined)) as Record<string, unknown> | undefined;
    const docNo = String(idv?.document_number ?? '').trim();
    const country = String(idv?.issuing_state ?? idv?.issuing_country ?? idv?.issuing_state_name ?? '').trim();
    return {
      sessionRef: b.session_id, ref: b.vendor_data, outcome,
      eventId: b.event_id ?? `${b.session_id}:${b.status}:${b.timestamp ?? ts}`,
      ...(outcome === 'verified' || outcome === 'declined' ? {
        birthYear: yearOf(idv?.date_of_birth),
        ...(docNo ? { documentKey: `${country}:${String(idv?.document_type ?? '')}:${docNo}` } : {}),
      } : {}),
    };
  }

  async erase(sessionRef: string) {
    const res = await this.fetchFn(`${this.base}/v3/session/${encodeURIComponent(sessionRef)}/delete/`, {
      method: 'DELETE',
      headers: { 'x-api-key': this.c.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ deletion_instruction: 'privacy_erasure' }),
    });
    if (!res.ok && res.status !== 404) throw new Error('Didit delete failed: ' + res.status);
  }
}

// ---------- Stripe Identity (about $1.50 a check, first 50 free) ----------

interface StripeCreds { secretKey: string; webhookSecret: string }
// requires_input with one of these means the check itself failed (billed); others mean "try again on the same session".
const STRIPE_FAILED = new Set([
  'consent_declined', 'document_expired', 'document_unverified_other', 'document_type_not_supported', 'selfie_document_missing_photo',
  'selfie_face_mismatch', 'selfie_manipulated', 'selfie_unverified_other', 'under_supported_age', 'country_not_supported',
]);

export class StripeIdentityVerifier implements IdVerifier {
  readonly provider = 'stripe' as const;
  constructor(private c: StripeCreds, private fetchFn: typeof fetch = fetch, private nowMs: () => number = Date.now) {}

  private async call(method: string, path: string, form?: Record<string, string>) {
    const res = await this.fetchFn('https://api.stripe.com' + path, {
      method,
      headers: { Authorization: 'Bearer ' + this.c.secretKey, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form ? new URLSearchParams(form).toString() : undefined,
    });
    if (!res.ok) throw new Error(`Stripe ${method} ${path} failed: ${res.status}`);
    return res.json() as Promise<Record<string, unknown>>;
  }

  async start(_site: Site, a: { ref: string; returnUrl: string }) {
    const j = await this.call('POST', '/v1/identity/verification_sessions', {
      type: 'document', 'options[document][require_matching_selfie]': 'true', 'options[document][require_live_capture]': 'true',
      'metadata[ref]': a.ref, client_reference_id: a.ref, return_url: a.returnUrl,
    });
    if (typeof j.id !== 'string' || typeof j.url !== 'string') throw new Error('Stripe returned no session');
    return { url: j.url, sessionRef: j.id };
  }

  async parseWebhook(headers: Record<string, string | undefined>, body: unknown, raw: string): Promise<IdResult | null> {
    const sig = h(headers, 'stripe-signature') ?? '';
    const parts = Object.fromEntries(sig.split(',').map((p) => p.split('=') as [string, string]).filter((p) => p.length === 2));
    const t = Number(parts.t);
    const v1s = sig.split(',').filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
    if (!raw || !Number.isFinite(t) || Math.abs(this.nowMs() / 1000 - t) > 300) return null;
    const want = hmac(this.c.webhookSecret, `${t}.${raw}`);
    if (!v1s.some((v) => sameHex(v, want))) return null;
    const ev = body as { id?: string; type?: string; data?: { object?: { id?: string; status?: string; client_reference_id?: string; metadata?: { ref?: string }; last_error?: { code?: string } } } };
    const o = ev?.data?.object;
    if (!o?.id || !ev.type?.startsWith('identity.verification_session.')) return null;
    let outcome: IdResult['outcome'] = 'open';
    if (ev.type.endsWith('.verified')) outcome = 'verified';
    else if (ev.type.endsWith('.canceled')) outcome = 'expired';
    else if (ev.type.endsWith('.requires_input') && STRIPE_FAILED.has(o.last_error?.code ?? '')) outcome = 'declined';
    return { sessionRef: o.id, ref: o.metadata?.ref ?? o.client_reference_id, outcome, eventId: ev.id };
  }

  async erase(sessionRef: string) {
    // Redaction removes the images, selfie and personal details from Stripe. A session still being processed can't be redacted yet.
    await this.call('POST', `/v1/identity/verification_sessions/${encodeURIComponent(sessionRef)}/redact`);
  }
}

export function createIdVerifiers(): Partial<Record<string, IdVerifier>> {
  const out: Partial<Record<string, IdVerifier>> = {};
  if (config.idVerifyJson) {
    const j = JSON.parse(config.idVerifyJson) as { didit?: DiditCreds; stripe?: StripeCreds };
    if (j.didit?.apiKey && j.didit.workflowId && j.didit.webhookSecret) out.didit = new DiditVerifier(j.didit);
    if (j.stripe?.secretKey && j.stripe.webhookSecret) out.stripe = new StripeIdentityVerifier(j.stripe);
  }
  // Dev only: a page that says "approve" or "decline" stands in for any vendor that isn't configured.
  if (config.idVerifyStub && process.env.NODE_ENV !== 'production') out.stub = new StubIdVerifier(config.publicApiUrl + '/dev/id-check');
  return out;
}
