// What keeps a group chat post from showing to the group (Jeff, Dec 15): the same rules as profiles, plus a short
// list of hateful or threatening words. A hit never reaches the group: the post is saved hidden, the author is told
// why, and the author shows up under Moderation → Chat so an admin can decide whether they should stay.
import { findContactInfo, findScamSignals, foldLookalikes } from './rules';
import { sexualWordingMatches } from './photo-text';
import { textFlags } from './niche';
import type { Site } from './types';

export type ChatHitCode = 'contact' | 'sexual' | 'explicit' | 'scam' | 'abuse' | 'fetish' | 'couple_third' | 'taught' | 'ai_gawker';

/** One reason a chat post was hidden. label is what admins and organizers read ("contact info", "sexual wording"). */
export interface ChatHit { code: ChatHitCode; label: string; found?: string }

export const CHAT_HIT_LABEL: Record<ChatHitCode, string> = {
  contact: 'contact info',
  sexual: 'sexual wording',
  explicit: 'explicit wording',
  scam: 'scam wording',
  abuse: 'hateful or threatening wording',
  fetish: 'fetish or gawker wording',
  couple_third: 'couple looking for a "third"',
  taught: 'matches what you taught WhatBox AI',
  ai_gawker: 'WhatBox AI: reads like a gawker',
};

/** The reasons an admin should look at first: these alone make the chat review item high risk. */
export const SERIOUS_CHAT_HITS: ChatHitCode[] = ['scam', 'abuse', 'fetish', 'couple_third'];

// Explicit body words. Profiles catch these through the username and sexual-wording checks; in chat they are hidden.
// Emoji innuendo: the eggplant, or "splash" next to a peach or tongue. A peach on its own is just fruit.
const EXPLICIT_EMOJI_RE = /\u{1F346}|(?:\u{1F351}|\u{1F445})[^\p{L}\p{N}]{0,6}\u{1F4A6}|\u{1F4A6}[^\p{L}\p{N}]{0,6}(?:\u{1F351}|\u{1F445})/u;
const EXPLICIT_RE = /\b(?:cock|cocks|pussy|pussies|slut|sluts|slutty|whore|whores|tits|titties|dick\s?pics?|nudes)\b/i;
// Kept short and unambiguous on purpose: slurs and threats, never ordinary swearing. "Retard" matters on HFriends.
const ABUSE_PATTERNS: RegExp[] = [
  /\b(?:kys|kill\s+(?:your|ur)\s*self|go\s+die|hope\s+you\s+die)\b/i,
  /\bi(?:'?ll|\s+will|\s+am\s+going\s+to|'?m\s+gonna)\s+(?:kill|hurt|find)\s+(?:you|u)\b/i,
  /\bn[i1!]gg(?:a|er|ah|uh|az|ers)\b/i,
  /\bf[a@]gg?[o0]ts?\b/i,
  /\br[e3]t[a@]rd(?:s|ed)?\b/i,
  /\btr[a@]nn(?:y|ies)\b/i,
  /\bk[i1]kes?\b/i,
  /\bwetbacks?\b/i,
];

/**
 * Every rule a group chat post breaks, without the checks that need the site's database or WhatBox AI (taught
 * words and the gawker score; services.ts adds those). Adult sites allow sexual wording, never contact details.
 */
export function chatContentHits(site: Site, body: string): ChatHit[] {
  const out: ChatHit[] = [];
  const folded = foldLookalikes(body);
  const add = (code: ChatHitCode, found?: string) => { if (!out.some((h) => h.code === code)) out.push({ code, label: CHAT_HIT_LABEL[code], ...(found ? { found } : {}) }); };
  const contact = findContactInfo(folded);
  if (contact.length) add('contact', [...new Set(contact.map((m) => m.kind))].join(', '));
  const scam = findScamSignals(folded);
  if (scam.length) add('scam', scam.join(', '));
  if (ABUSE_PATTERNS.some((re) => re.test(folded))) add('abuse');
  if (site.settings.mode !== 'adult') {
    const sexual = sexualWordingMatches(folded);
    if (sexual.length) add('sexual', sexual.map((s) => s.label).join(', '));
    if (EXPLICIT_RE.test(folded) || EXPLICIT_EMOJI_RE.test(body)) add('explicit');
  }
  for (const f of textFlags(site, folded, 'Group chat')) add(f.code === 'couple_third' ? 'couple_third' : 'fetish');
  return out;
}

/** What the author is told when a post is hidden, in one sentence. */
export function chatHiddenMessage(hits: ChatHit[]): string {
  const codes = hits.map((h) => h.code);
  if (codes.includes('contact')) return 'Your post wasn’t shown to the group: contact details can’t be shared in group chat.';
  if (codes.includes('scam')) return 'Your post wasn’t shown to the group because it looks like a common scam. A moderator will take a look.';
  if (codes.includes('abuse')) return 'Your post wasn’t shown to the group: hateful or threatening words aren’t allowed.';
  if (codes.some((c) => c === 'sexual' || c === 'explicit')) return 'Your post wasn’t shown to the group: sexual wording isn’t allowed in group chat.';
  return 'Your post wasn’t shown to the group because it breaks the group chat rules. A moderator will take a look.';
}
