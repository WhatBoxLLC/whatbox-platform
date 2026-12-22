// Checks one photo. The image lives only in memory for the length of the request.
import { contactInPhotoText, findContactInfo, findScamSignals, profanityIn, sexualName, sexualSolicitationIn, sexualWordingIn, socialAppIn } from '@whatbox/core';
import { randomBytes } from 'node:crypto';
import jsQR from 'jsqr';
import sharp from 'sharp';
import type { CheckResult, ContactKind, Engines, Rating, TextResult } from './types';

export const MAX_BYTES = 10 * 1024 * 1024;
const ENGINE_EDGE = 2048; // Content Safety takes up to 4 MB; a 2048px JPEG stays well under
const QR_EDGE = 1200;

export class CheckError extends Error {
  constructor(public code: string, message: string, public status = 400) { super(message); }
}

// Content Safety returns 0, 2, 4 or 6. 2 is "low" (revealing clothing, suggestive poses); 4 and up
// is nudity or sexual activity.
export function ratingFor(severity: number): Rating {
  if (severity >= 4) return 'explicit';
  if (severity >= 2) return 'suggestive';
  return 'safe';
}

/** Contact details in text read off a photo, including cut-off numbers and digits OCR read as letters. */
export function contactIn(text: string): { kind: ContactKind; text: string }[] {
  return contactInPhotoText(text);
}

async function decodeQr(img: sharp.Sharp): Promise<string[]> {
  const { data, info } = await img.clone()
    .resize({ width: QR_EDGE, height: QR_EDGE, fit: 'inside', withoutEnlargement: true })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const hit = jsQR(new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength), info.width, info.height, { inversionAttempts: 'attemptBoth' });
  return hit?.data ? [hit.data] : [];
}

export async function checkPhoto(input: Buffer, engines: Engines, want: { adult: boolean; contact: boolean; pro?: boolean; stature?: boolean }): Promise<CheckResult> {
  const started = Date.now();
  if (!input.byteLength) throw new CheckError('no_image', 'Send the photo as the request body.');
  if (input.byteLength > MAX_BYTES) throw new CheckError('too_big', 'Photos can be up to 10 MB.', 413);
  let base: sharp.Sharp;
  try {
    base = sharp(input, { limitInputPixels: 50_000_000 }).rotate();
    const meta = await sharp(input, { limitInputPixels: 50_000_000 }).metadata();
    if (!meta.format || !['jpeg', 'png', 'webp', 'heif', 'avif', 'gif', 'tiff'].includes(meta.format)) throw new Error('format');
  } catch {
    throw new CheckError('not_an_image', 'That file is not a photo we can read. Send a JPEG, PNG, WebP or HEIC.', 415);
  }
  const jpeg = await base.clone()
    .resize({ width: ENGINE_EDGE, height: ENGINE_EDGE, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' }).jpeg({ quality: 85 }).toBuffer();

  const [severity, text, qr, pro, stature] = await Promise.all([
    want.adult ? engines.adultSeverity(jpeg) : Promise.resolve(0),
    want.contact ? engines.readText(jpeg) : Promise.resolve(''),
    want.contact ? decodeQr(base) : Promise.resolve([] as string[]),
    // optional and best effort: the model can refuse (its own content filter) or time out, and the
    // adult and contact answers still go back
    want.pro ? engines.proLook(jpeg).catch(() => null) : Promise.resolve(null),
    want.stature ? engines.statureLook(jpeg).catch(() => null) : Promise.resolve(null),
  ]);

  const matches = want.contact ? [...contactIn(text), ...qr.map((q) => ({ kind: 'qr' as const, text: q.slice(0, 200) }))] : [];
  const kinds = [...new Set(matches.map((m) => m.kind))];
  // Sexual solicitation written on the photo ("text me if you're DTF"). Part of the contact check: same OCR text,
  // no extra cost. The caller decides what to do with it (adult sites may ignore it).
  const sexual = want.contact ? sexualSolicitationIn(text) : [];
  // Swearing or slurs written on it, and signs it is a social app screenshot (Snapchat, Instagram, TikTok) or
  // carries a hashtag: same OCR text, no extra cost.
  const bad = want.contact ? profanityIn(text) : [];
  const social = want.contact ? socialAppIn(text) : { apps: [], cues: [] };
  return {
    id: 'chk_' + randomBytes(8).toString('hex'),
    rating: want.adult ? ratingFor(severity) : 'safe',
    adult: { checked: want.adult, severity },
    contact: { checked: want.contact, found: matches.length > 0, kinds, matches },
    sexualText: { checked: want.contact, found: sexual.length > 0, labels: sexual },
    profanity: { checked: want.contact, found: bad.length > 0, labels: bad },
    socialApp: { checked: want.contact, found: social.apps.length > 0 || social.cues.includes('hashtag'), apps: social.apps, cues: social.cues },
    pro: pro ? { checked: true, score: pro.score, cues: pro.cues } : { checked: false, score: 0, cues: [] },
    stature: stature ? { checked: true, ...stature } : { checked: false, view: 'none', score: 0, cues: [] },
    ms: Date.now() - started,
  };
}

export const TEXT_MAX = 4000;

/**
 * Rule checks on member-written text (a caption, bio or message) and a username. The same rules the WhatBox
 * dating sites use for messages and profiles: contact details (phone, email, web address, social and gamer
 * handles, "same name on Snap"), sexual solicitation (DTF, FWB, nudes, penis size), common scam wording and
 * sexual usernames ("7in19YO"). Negated wording ("no hookups") stays clean. Nothing is stored.
 */
export function checkText(text: string, name = ''): Omit<TextResult, 'id' | 'gawker' | 'ms'> {
  const found = text ? findContactInfo(text) : [];
  const matches = found.map((m) => ({ kind: m.kind, text: text.slice(m.start, m.end), start: m.start, end: m.end }));
  const kinds = [...new Set(matches.map((m) => m.kind))];
  const sexual = text ? sexualWordingIn(text) : [];
  const scam = text ? findScamSignals(text) : [];
  const nameWhy = name ? sexualName(name) : null;
  // a username that is itself a handle or phone number ("snap_me_jess", "5551234567")
  const nameContact = name ? findContactInfo(name).map((m) => m.kind) : [];
  return {
    contact: { checked: !!text, found: matches.length > 0, kinds, matches },
    sexualText: { checked: !!text, found: sexual.length > 0, labels: sexual },
    scam: { checked: !!text, found: scam.length > 0, labels: scam },
    name: { checked: !!name, found: !!nameWhy || nameContact.length > 0, sexual: nameWhy, contactKinds: [...new Set(nameContact)] },
    flagged: matches.length > 0 || sexual.length > 0 || scam.length > 0 || !!nameWhy || nameContact.length > 0,
  };
}
