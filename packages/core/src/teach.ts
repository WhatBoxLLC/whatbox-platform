// "Missed by WhatBox AI": an admin reports something the automatic checks let through (a username like
// "7in19YO", "text me if your DTF" in a photo, a gawker's About me, a scam message), says what is wrong
// with it, and can tell WhatBox to look for the same words from now on.
//
// Each report is a lesson, kept in that site's own database (lessons never mix between sites). A lesson can
// carry a pattern: the words to look for. Patterns are checked on display names, About me and messages as
// they are written, and can be run over existing members. Text lessons are also handed to WhatBox AI's text
// check as examples, so the AI learns what this site's moderators mean. A platform admin can share a
// pattern with every site; only the pattern and its labels are shared, never the example or the member.
//
// Kept separate from the rest of moderation on purpose: it is part of the moderation add-on.

export type LessonIssue = 'contact' | 'sexual' | 'gawker' | 'scam' | 'fake' | 'underage' | 'other';
export type LessonWhere = 'name' | 'about' | 'photo' | 'message';
export type PatternMode = 'words' | 'shape';

export const LESSON_ISSUES: { value: LessonIssue; label: string; short: string }[] = [
  { value: 'contact', label: 'Contact info (phone, email, app handle)', short: 'contact info' },
  { value: 'sexual', label: 'Sexual or coded wording (DTF, 7in)', short: 'sexual wording' },
  { value: 'gawker', label: 'Gawker or fetish account', short: 'gawker or fetish' },
  { value: 'scam', label: 'Scammer', short: 'scammer' },
  { value: 'fake', label: 'Fake profile or stolen photos', short: 'fake profile' },
  { value: 'underage', label: 'Might be under 18', short: 'might be under 18' },
  { value: 'other', label: 'Something else', short: 'other' },
];
export const LESSON_WHERE: { value: LessonWhere; label: string }[] = [
  { value: 'name', label: 'Username' },
  { value: 'about', label: 'About me' },
  { value: 'photo', label: 'Photo' },
  { value: 'message', label: 'Message' },
];
export const issueLabel = (i: LessonIssue) => LESSON_ISSUES.find((x) => x.value === i)?.short ?? i;

export interface LessonPattern {
  /** What to look for, as the admin typed it, e.g. "DTF", "text me", "7in19YO". */
  text: string;
  /** words: these words, however they are spaced or dotted ("D.T.F", "d t f").
   *  shape: the same letters with any numbers ("7in19YO" also finds "8in22yo"). */
  mode: PatternMode;
}

export interface AiLesson {
  id: string;
  createdAt: string;
  createdBy: string; // admin email
  updatedAt?: string;
  where: LessonWhere;
  issues: LessonIssue[];
  /** The admin's explanation: what is wrong and how to spot it. */
  note: string;
  /** The example that was missed (a profile, a photo or a message on this site). Cleared when the member is erased. */
  memberId?: string;
  photoId?: string;
  messageId?: string;
  /** The text that was missed: a username, part of About me, a message, or the words the admin read in a photo. */
  example?: string;
  /** Words to look for from now on. A lesson without one is an example for WhatBox AI only. */
  pattern?: LessonPattern;
  /** Off = kept for the record, not used by any check. */
  active: boolean;
  /** Platform admins only: the pattern (not the example or note) is used on every site. */
  shared?: boolean;
  hits: number;
  lastHitAt?: string;
}

/** A pattern a platform admin shared with every site. No example, no member, no site name. */
export interface SharedPattern {
  id: string; // the lesson it came from
  pattern: LessonPattern;
  issues: LessonIssue[];
  createdAt: string;
  createdBy: string;
}

export interface LessonHit {
  lessonId: string;
  issues: LessonIssue[];
  pattern: string;
  found: string; // the text that matched
  shared: boolean;
}

export const LESSON_NOTE_MAX = 600;
export const LESSON_EXAMPLE_MAX = 600;
export const PATTERN_MIN = 2;
export const PATTERN_MAX = 60;

// Letters and digits people swap to dodge filters. Used only when the pattern has no digits of its own.
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's', '!': 'i' };
const SEP = '[\\s._\\-*+~|/\\\\]*'; // what people put between letters: spaces, dots, dashes, stars

function fold(s: string): string {
  return s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Splits a pattern into runs of letters and runs of digits, e.g. "7in19YO" -> ["7","in","19","yo"]. */
export function patternTokens(text: string): string[] {
  return fold(text).match(/[a-z]+|[0-9]+/g) ?? [];
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The regular expression for a pattern. Null when there is nothing to look for. */
export function compilePattern(p: LessonPattern): RegExp | null {
  const tokens = patternTokens(p.text);
  if (!tokens.length) return null;
  const parts: string[] = [];
  for (const t of tokens) {
    if (/^[0-9]+$/.test(t)) parts.push(p.mode === 'shape' ? '[0-9]{1,3}' : escape(t));
    // a short all-letter word may be written with gaps or dots: "d.t.f", "d t f"
    else if (tokens.length === 1 && t.length <= 5) parts.push(t.split('').map(escape).join(SEP));
    else parts.push(escape(t));
  }
  // whole words only: "dtf" is not found inside "adtfx", but "dtf" is found in "dtf?" and "#dtf"
  return new RegExp(`(?<![a-z0-9])${parts.join(SEP)}(?![a-z])`, 'g');
}

/** Checks a pattern before it is saved. Returns a plain-English problem, or null. */
export function patternProblem(p: LessonPattern): string | null {
  const text = p.text.trim();
  if (text.length < PATTERN_MIN || text.length > PATTERN_MAX) return `Words to look for must be ${PATTERN_MIN} to ${PATTERN_MAX} characters.`;
  const tokens = patternTokens(text);
  const letters = tokens.filter((t) => /[a-z]/.test(t)).join('');
  if (!tokens.length) return 'Type letters or numbers to look for.';
  if (p.mode === 'shape' && !tokens.some((t) => /[0-9]/.test(t))) return '"Any numbers" needs a pattern with numbers in it, like 7in19yo.';
  // a single very common short word would flag half the site
  if (letters.length < 2 && !(p.mode === 'words' && tokens.some((t) => /[0-9]/.test(t)) && tokens.join('').length >= 3)) return 'That is too short to look for safely. Add a few more letters.';
  if (tokens.length === 1 && COMMON.has(tokens[0])) return `"${tokens[0]}" is too common a word: it would flag ordinary profiles. Use a longer phrase.`;
  return null;
}
const COMMON = new Set(['a', 'i', 'me', 'my', 'we', 'us', 'you', 'your', 'the', 'and', 'or', 'to', 'of', 'in', 'on', 'it', 'is', 'am', 'be', 'do', 'go', 'so', 'no', 'yes', 'hi', 'hey', 'love', 'like', 'fun', 'man', 'woman', 'men', 'women', 'date', 'dating', 'single', 'friend', 'friends', 'text', 'call', 'meet', 'chat', 'here', 'look', 'looking', 'for', 'with', 'want', 'just', 'real']);

/** Where a pattern is found in a text: the matched text for each hit. Also looks past letter swaps (s3x, d7f). */
export function findPattern(p: LessonPattern, text: string): string[] {
  const re = compilePattern(p);
  if (!re || !text) return [];
  const raw = fold(text);
  const out = new Set<string>();
  // cut the hit from the original text when folding kept the length (it nearly always does)
  const pick = (m: RegExpMatchArray) => (raw.length === text.length ? text.slice(m.index!, m.index! + m[0].length) : m[0]).trim();
  for (const m of raw.matchAll(re)) out.add(pick(m));
  if (!out.size && !/[0-9]/.test(p.text)) {
    const swapped = raw.replace(/[0-9@$!]/g, (c) => LEET[c] ?? c); // one for one, so positions still line up
    for (const m of swapped.matchAll(re)) out.add(pick(m));
  }
  return [...out].slice(0, 3);
}

/** Every active lesson (and shared pattern) found in a text. */
export function findLessons(lessons: Pick<AiLesson, 'id' | 'pattern' | 'issues' | 'active'>[], shared: SharedPattern[], text: string): LessonHit[] {
  if (!text?.trim()) return [];
  const hits: LessonHit[] = [];
  const seen = new Set<string>();
  for (const l of lessons) {
    if (!l.active || !l.pattern) continue;
    const found = findPattern(l.pattern, text);
    if (found.length) { hits.push({ lessonId: l.id, issues: l.issues, pattern: l.pattern.text, found: found[0], shared: false }); seen.add(patternKey(l.pattern)); }
  }
  for (const s of shared) {
    if (seen.has(patternKey(s.pattern))) continue; // the site's own lesson already said it
    const found = findPattern(s.pattern, text);
    if (found.length) hits.push({ lessonId: s.id, issues: s.issues, pattern: s.pattern.text, found: found[0], shared: true });
  }
  return hits;
}
export const patternKey = (p: LessonPattern) => `${p.mode}:${patternTokens(p.text).map((t) => (p.mode === 'shape' && /^[0-9]+$/.test(t) ? '#' : t)).join(' ')}`;

/** One evidence line for the review queue, e.g. `Username: "7in19YO" (sexual wording; you taught "7in19yo")`. */
export function hitSignal(where: string, h: LessonHit): string {
  return `${where}: "${h.found}" (${h.issues.map(issueLabel).join(', ')}; ${h.shared ? 'WhatBox pattern' : 'you taught'} "${h.pattern}")`;
}

/** Suggests what to look for, from the text the admin reported: a username with numbers in it becomes a shape. */
export function suggestPattern(where: LessonWhere, example: string): LessonPattern | null {
  const t = example.trim();
  if (!t) return null;
  if (where === 'name') {
    const shape: LessonPattern = { text: t.slice(0, PATTERN_MAX), mode: /[0-9]/.test(t) && /[a-z]/i.test(t) ? 'shape' : 'words' };
    return patternProblem(shape) ? null : shape;
  }
  // longer texts: the admin picks the words, nothing is guessed
  return null;
}

/** Lesson examples for WhatBox AI's text check: newest first, text lessons only, short. */
export function aiExamples(lessons: AiLesson[], max = 8): { text: string; label: string; note: string }[] {
  return lessons
    .filter((l) => l.active && l.where !== 'photo' && (l.example || l.pattern))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, max)
    .map((l) => ({ text: (l.example || l.pattern!.text).slice(0, 300), label: l.issues.join(','), note: l.note.slice(0, 200) }));
}
