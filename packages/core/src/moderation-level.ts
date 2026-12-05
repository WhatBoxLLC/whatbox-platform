import type { ModerationItem } from './types';
import { SCAM_PATTERNS } from './rules';

export type ModerationLevel = 'high' | 'medium' | 'low';
export const MODERATION_LEVELS: ModerationLevel[] = ['high', 'medium', 'low'];

const SCAM_LABELS = new Set(SCAM_PATTERNS.map(([, label]) => label));
const has = (reasons: string[], re: RegExp) => reasons.some((r) => re.test(r));
const scamWording = (reasons: string[]) => reasons.some((r) => SCAM_LABELS.has(r)) || has(reasons, /scam/i);

/**
 * How risky a waiting moderation item is, for every kind, so admins can sort the whole queue by risk.
 * Possible-scammer items keep the score's own confidence. The rest go by what raised them:
 *  - high: money/scam wording, the same message to many people, contact details written on a photo,
 *    an ID that says under 18 or was used on another account, fetish/"third"/gawker accounts, several member reports,
 *    and removal requests (a real person asking for content to come down).
 *  - medium: contact info in text, sexual wording, answers that don't add up, a single member report.
 *  - low: an ordinary new upload, a height just past the medical dwarfism cutoff (4' 10") on DateALittle, a spam removal request, an email move with no matching account.
 * Derived from the item each time, so old items get a level too and rule changes apply everywhere.
 */
export function moderationLevel(i: Pick<ModerationItem, 'kind' | 'reasons' | 'confidence' | 'memberId' | 'summary'>): ModerationLevel {
  const r = i.reasons ?? [];
  switch (i.kind) {
    case 'risk': return i.confidence ?? 'low';
    case 'message':
      if (scamWording(r) || has(r, /^same message sent to/)) return 'high';
      return 'medium';
    case 'profile':
      if (scamWording(r)) return 'high';
      if (has(r, /contact info|sexual|gawker|fetish/i)) return 'medium';
      return 'low';
    case 'photo':
      if (has(r, /(phone number|email address|web address|social media handle|QR code) in photo/)) return 'high';
      if (has(r, /sexual wording|professionally shot|explicit|rated (explicit|suggestive)/i)) return 'medium';
      return 'low';
    case 'report': {
      const n = Number(r.map((x) => /^(\d+) reports? total$/.exec(x)?.[1]).find(Boolean) ?? 1);
      return n >= 3 ? 'high' : 'medium';
    }
    case 'member': {
      const text = [i.summary, ...r].join(' ');
      if (/under 18|same ID|fetish|gawker|"third"|scam/i.test(text)) return 'high';
      if (/medical (range|cutoff) for dwarfism/i.test(text)) return 'low';
      return 'medium';
    }
    case 'email': return i.memberId ? 'medium' : 'low';
    case 'takedown': return has(r, /looks like spam/) ? 'low' : 'high';
    default: return 'medium';
  }
}
