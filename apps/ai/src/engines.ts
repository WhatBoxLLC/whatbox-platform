// Detection back ends. Azure AI Content Safety rates sexual content; Azure AI Vision reads any
// text in the photo (OCR). Both are called over REST with the image in the request body, and
// neither keeps the image. QR codes are decoded locally (see check.ts), so they cost nothing.
// The "professional photo" score uses an Azure OpenAI vision model in WhatBox's own Azure account
// (not used for training; the image is sent at low detail and not stored by us).
import type { Engines } from './types';

const TIMEOUT_MS = 15_000;

async function call(url: string, init: RequestInit): Promise<unknown> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) {
    // Never log the body we sent. The error body from Azure has no image data.
    const detail = (await res.text().catch(() => '')).slice(0, 300);
    throw new Error(`${new URL(url).pathname} answered ${res.status} ${detail}`);
  }
  return res.json();
}

/** Told to judge how the photo was made, never how attractive the person is. */
export const PRO_PROMPT = `You review dating-profile photos for a fake-profile check. Rate only HOW THE PHOTO WAS MADE, not the person.
Score 0 to 1 how likely it is a professional or commercial photo (studio shoot, model or fashion shoot, stock photo,
glamour or boudoir shoot, magazine or advertising image, heavy professional retouching) rather than a photo a regular
person took of themselves or a friend took (phone snapshot, selfie, casual or candid photo, event photo).
Cues for professional: studio or softbox lighting, seamless or backdrop background, shallow depth of field from a
large-sensor lens, posed model or fashion framing, flawless retouched skin, magazine-style color grading, watermark or
agency logo. Cues for personal: phone selfie angle, mirror, ordinary room or car, flash glare, uneven light, clutter.
Do not consider attractiveness, body, age, race or clothing amount. A nicely lit personal photo is not professional.
Answer only JSON: {"score": number, "cues": [up to 4 short phrases naming what you saw]}.`;

export class AzureEngines implements Engines {
  name = 'azure';
  constructor(
    private cs: { endpoint: string; key: string },
    private vision: { endpoint: string; key: string },
    private openai?: { endpoint: string; key: string; deployment: string },
  ) {}

  async proLook(jpeg: Buffer) {
    if (!this.openai?.endpoint || !this.openai.key) return null;
    const url = `${this.openai.endpoint.replace(/\/$/, '')}/openai/deployments/${encodeURIComponent(this.openai.deployment)}/chat/completions?api-version=2024-10-21`;
    const out = (await call(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': this.openai.key },
      body: JSON.stringify({
        temperature: 0, max_tokens: 120, response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: PRO_PROMPT },
          { role: 'user', content: [{ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + jpeg.toString('base64'), detail: 'low' } }] },
        ],
      }),
    })) as { choices?: { message?: { content?: string } }[] };
    return parseProLook(out.choices?.[0]?.message?.content ?? '');
  }

  async adultSeverity(jpeg: Buffer) {
    const out = (await call(`${this.cs.endpoint.replace(/\/$/, '')}/contentsafety/image:analyze?api-version=2024-09-01`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Ocp-Apim-Subscription-Key': this.cs.key },
      body: JSON.stringify({ image: { content: jpeg.toString('base64') }, categories: ['Sexual'], outputType: 'FourSeverityLevels' }),
    })) as { categoriesAnalysis?: { category: string; severity: number }[] };
    return out.categoriesAnalysis?.find((c) => c.category === 'Sexual')?.severity ?? 0;
  }

  async readText(jpeg: Buffer) {
    const out = (await call(`${this.vision.endpoint.replace(/\/$/, '')}/computervision/imageanalysis:analyze?api-version=2024-02-01&features=read`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream', 'Ocp-Apim-Subscription-Key': this.vision.key },
      body: new Uint8Array(jpeg),
    })) as { readResult?: { blocks?: { lines?: { text: string }[] }[] } };
    return (out.readResult?.blocks ?? []).flatMap((b) => (b.lines ?? []).map((l) => l.text)).join('\n');
  }
}

// Local dev and CI: no Azure calls. Every photo is safe and has no text, but QR codes are still found.
export class StubEngines implements Engines {
  name = 'stub';
  async adultSeverity() { return 0; }
  async readText() { return ''; }
  async proLook() { return null; }
}

/** Reads the model's JSON answer. Anything unexpected counts as "not checked" rather than a guess. */
export function parseProLook(text: string): { score: number; cues: string[] } | null {
  try {
    const j = JSON.parse(text) as { score?: unknown; cues?: unknown };
    const score = Number(j.score);
    if (!Number.isFinite(score)) return null;
    const cues = Array.isArray(j.cues) ? j.cues.filter((c): c is string => typeof c === 'string').map((c) => c.trim().slice(0, 60)).filter(Boolean).slice(0, 4) : [];
    return { score: Math.round(Math.min(1, Math.max(0, score)) * 100) / 100, cues };
  } catch { return null; }
}
