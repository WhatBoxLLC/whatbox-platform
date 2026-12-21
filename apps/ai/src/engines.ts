// Detection back ends. Azure AI Content Safety rates sexual content; Azure AI Vision reads any
// text in the photo (OCR). Both are called over REST with the image in the request body, and
// neither keeps the image. QR codes are decoded locally (see check.ts), so they cost nothing.
// The "professional photo" score uses an Azure OpenAI vision model in WhatBox's own Azure account
// (not used for training; the image is sent at low detail and not stored by us).
import type { Engines, GawkerLook, StatureLook, StatureView, TextExample } from './types';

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

/** DateALittle and other sites for little people (Jeff, Dec 21 2026): does the photo look like a little person? Only body
 *  proportions and size against what's around them; never attractiveness. A face-only photo can't show it, so it says so. */
export const STATURE_PROMPT = `You help moderate a dating site for little people (people with dwarfism or short stature). Members who say they
are little people but post photos of an average-height person are often fake or gawker accounts, so a moderator reviews them.
Look at the main person in this dating-profile photo and judge ONLY whether they show visible physical features of dwarfism
or short stature:
- arms and legs noticeably short compared with the torso; hands or fingers short
- a head that looks large compared with the body; a prominent forehead with a short body
- bowed legs, a short trunk, or other skeletal differences
- clearly much shorter than the adults, doorways, counters, chairs, cars or other objects around them
view: "none" (no person), "face" (only the face or head and shoulders: body proportions can't be judged), "upper" (torso and
arms show), "full" (most of the body including legs), "group" (several people and it's unclear who the member is).
score 0 to 1: how likely the main person has dwarfism or short stature. 0 = clearly average-height proportions with enough of the
body showing to tell; 0.5 = can't tell (face only, heavy crop, sitting with nothing to compare). Some little people have
proportionate short stature: when the only cue would be height and nothing in the photo shows scale, stay near 0.5.
Do not consider attractiveness, weight, age, race, clothing or disability other than stature.
Answer only JSON: {"view": string, "score": number, "cues": [up to 3 short phrases naming what you saw]}.`;

/** The gawker/fetish text check. Written to protect the members a niche site is for, without judging ordinary
 *  attraction: a tall person who likes short people, or someone open to dating a wheelchair user, is fine. */
export const GAWKER_PROMPT = (niche: 'dwarfism' | 'disability') => `You help moderate a dating site for ${niche === 'dwarfism'
  ? 'little people (people with dwarfism or short stature) and the people who want to date them'
  : 'people with disabilities and the people who want to date them'}.
Read one profile text or message and score 0 to 1 how likely it was written by a "gawker" or fetish account rather
than someone looking for a real relationship or friendship.
Gawker or fetish signs: treating ${niche === 'dwarfism' ? 'little people' : 'disabled people'} as a novelty, bucket-list item, experiment or
sexual curiosity; focusing on ${niche === 'dwarfism' ? 'size, height difference, "pocket" or body proportions' : 'stumps, braces, wheelchairs, helplessness or the disability itself'} in a sexual way;
${niche === 'dwarfism' ? 'the slur "midget"; ' : 'calling themselves a "devotee", "admirer" or "pretender"; '}couples looking for a "third"; crude sexual opening lines.
NOT signs: simply liking ${niche === 'dwarfism' ? 'short people or being tall' : 'disabled people or not being disabled'}; describing their own condition, height or needs;
setting boundaries ("no devotees", "don't call me a midget"); ordinary flirting; casual dating.
category: "slur", "fetish", "couple_third", "gawker" (curiosity/novelty without sexual detail) or "none".
Answer only JSON: {"score": number, "category": string, "cues": [up to 3 short quotes or phrases from the text]}.`;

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

  async statureLook(jpeg: Buffer) {
    if (!this.openai?.endpoint || !this.openai.key) return null;
    const url = `${this.openai.endpoint.replace(/\/$/, '')}/openai/deployments/${encodeURIComponent(this.openai.deployment)}/chat/completions?api-version=2024-10-21`;
    const out = (await call(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': this.openai.key },
      body: JSON.stringify({
        // proportions need more than the 512px low-detail view, so this one is sent at auto detail
        temperature: 0, max_tokens: 120, response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: STATURE_PROMPT },
          { role: 'user', content: [{ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + jpeg.toString('base64'), detail: 'auto' } }] },
        ],
      }),
    })) as { choices?: { message?: { content?: string } }[] };
    return parseStatureLook(out.choices?.[0]?.message?.content ?? '');
  }

  async gawkerLook(text: string, niche: 'dwarfism' | 'disability', examples: TextExample[] = []) {
    if (!this.openai?.endpoint || !this.openai.key) return null;
    const url = `${this.openai.endpoint.replace(/\/$/, '')}/openai/deployments/${encodeURIComponent(this.openai.deployment)}/chat/completions?api-version=2024-10-21`;
    const out = (await call(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': this.openai.key },
      body: JSON.stringify({
        temperature: 0, max_tokens: 120, response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: GAWKER_PROMPT(niche) + examplesPrompt(examples) }, { role: 'user', content: text }],
      }),
    })) as { choices?: { message?: { content?: string } }[] };
    return parseGawkerLook(out.choices?.[0]?.message?.content ?? '');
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
  async statureLook() { return null; }
  async gawkerLook() { return null; }
}

/** The site's moderators' "Missed by WhatBox AI" examples, added to the system prompt as things to score high. */
export function examplesPrompt(examples: TextExample[]): string {
  if (!examples.length) return '';
  const lines = examples.map((e) => `- ${JSON.stringify(e.text)}${e.label ? ` [${e.label}]` : ''}${e.note ? `. Moderator's note: ${e.note.replace(/\s+/g, ' ')}` : ''}`);
  return `\n\nThis site's moderators flagged these texts after earlier checks missed them. Treat the same wording, codes and
intent (including spelling tricks, spacing and numbers standing in for letters) as strong signs, and score them high:
${lines.join('\n')}`;
}

const CATEGORIES = new Set(['none', 'gawker', 'fetish', 'slur', 'couple_third']);
/** Reads the model's JSON answer for the text check. Anything unexpected counts as "not checked". */
export function parseGawkerLook(text: string): GawkerLook | null {
  try {
    const j = JSON.parse(text) as { score?: unknown; category?: unknown; cues?: unknown };
    const score = Number(j.score);
    if (!Number.isFinite(score)) return null;
    const category = (typeof j.category === 'string' && CATEGORIES.has(j.category) ? j.category : 'none') as GawkerLook['category'];
    const cues = Array.isArray(j.cues) ? j.cues.filter((c): c is string => typeof c === 'string').map((c) => c.trim().slice(0, 80)).filter(Boolean).slice(0, 3) : [];
    return { score: Math.round(Math.min(1, Math.max(0, score)) * 100) / 100, category, cues };
  } catch { return null; }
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

const VIEWS = new Set<StatureView>(['none', 'face', 'upper', 'full', 'group']);
/** Reads the model's JSON answer for the stature look. Anything unexpected counts as "not checked". */
export function parseStatureLook(text: string): StatureLook | null {
  try {
    const j = JSON.parse(text) as { view?: unknown; score?: unknown; cues?: unknown };
    const score = Number(j.score);
    if (!Number.isFinite(score) || typeof j.view !== 'string' || !VIEWS.has(j.view as StatureView)) return null;
    const cues = Array.isArray(j.cues) ? j.cues.filter((c): c is string => typeof c === 'string').map((c) => c.trim().slice(0, 60)).filter(Boolean).slice(0, 3) : [];
    return { view: j.view as StatureView, score: Math.round(Math.min(1, Math.max(0, score)) * 100) / 100, cues };
  } catch { return null; }
}
