// Contact details hidden in ordinary-looking text (Dec 2026).
//
// Phone numbers scattered one digit at a time through About me or a message:
//   "...here. +1 And I could make nothing with 2 it. I didn't meet the 5 person with whom I can share 4 happiness,
//    family life 2 and ... love 1. ... 3 I am ... 6 cheerful ... honest 9 ... 6 Let's ... 3 for each man..."
// Read in order the lone digits spell +1 254 213 6963. Mixed digits and number words ("two5four 213 six9six3"),
// and email addresses with the provider spelled out or broken up ("jo22 g m a i l com", "jo22 on yahoo dot com",
// "email me: jo_22", "jo @ hotmail") are caught here too.
//
// Ordinary numbers must stay clean: ages ("I'm 45"), heights (5'4, 5 ft 4), kids and pets ("2 kids ages 7 and 9",
// "3 dogs"), years, times, ranges ("2 or 3"), money, lists. Those are dropped before the digits are read in order,
// and what's left must still look like a phone number and come from several lone numbers.

export interface HiddenContactMatch { start: number; end: number; kind: 'phone' | 'email'; scattered?: boolean }

// A lone number: not glued to letters, other digits, or number punctuation (5'4, 10:30, 3/4, 1.5, $20, #1, 2nd, 50s, 4x4, 100%).
const LONE_NUMBER_RE = /(?<![\w$#@%'’/:+.-]|\d[.,])(\+?)(\d{1,4})(?![\w'’"”%°/:]|[.,-]\d)/g;
// Words after a number that make it a count, a measure or a time, not a hidden digit.
const UNIT_AFTER = new Set([
  'year', 'years', 'yr', 'yrs', 'yo', 'y', 'month', 'months', 'mo', 'mos', 'week', 'weeks', 'wk', 'wks', 'day', 'days', 'night', 'nights',
  'hour', 'hours', 'hr', 'hrs', 'minute', 'minutes', 'min', 'mins', 'second', 'seconds', 'sec', 'secs', 'decade', 'decades', 'weekend', 'weekends',
  'kid', 'kids', 'kiddo', 'kiddos', 'child', 'children', 'son', 'sons', 'daughter', 'daughters', 'boy', 'boys', 'girl', 'girls', 'baby', 'babies',
  'grandkid', 'grandkids', 'grandchild', 'grandchildren', 'grandson', 'grandsons', 'granddaughter', 'granddaughters', 'teen', 'teens', 'adult', 'adults',
  'dog', 'dogs', 'cat', 'cats', 'pet', 'pets', 'horse', 'horses', 'fur', 'brother', 'brothers', 'sister', 'sisters', 'sibling', 'siblings',
  'men', 'women', 'man', 'woman', 'people', 'friends', 'ft', 'feet', 'foot', 'inch', 'inches', 'in', 'cm', 'm', 'meter', 'meters', 'metres', 'kg', 'kgs',
  'lb', 'lbs', 'pound', 'pounds', 'stone', 'mile', 'miles', 'mi', 'km', 'kms', 'am', 'pm', 'a.m', 'p.m', 'o', 'oclock', 'percent', 'degrees',
  'times', 'time', 'of', 'or', 'to', 'out', 'x', 'k', 'th', 'st', 'nd', 'rd', 'dollars', 'bucks', 'grand', 'star', 'stars', 'more', 'less',
]);
// Words before a number that make it an age, a size, an amount or a label.
const WORD_BEFORE = new Set([
  'age', 'ages', 'aged', 'im', 'i\'m', 'i’m', 'am', 'is', 'are', 'was', 'turned', 'turning', 'turn', 'size', 'sizes', 'top', 'over', 'under', 'about',
  'around', 'nearly', 'almost', 'approx', 'approximately', 'roughly', 'only', 'number', 'no', 'grade', 'level', 'chapter', 'season', 'part', 'version',
  'room', 'apt', 'unit', 'gen', 'class', 'of', 'than', 'between', 'from', 'every', 'each', 'per', 'height',
  'weight', 'zone', 'highway', 'hwy', 'route', 'interstate', 'channel', 'psalm', 'psalms', 'john', 'verse', 'corinthians', 'mark', 'luke',
  'matthew', 'genesis', 'romans', 'philippians', 'proverbs', 'jeremiah', 'isaiah', 'sz', 'type', 'stage', 'step', 'steps',
]);

interface Lone { start: number; end: number; digits: string; plus: boolean }

const wordAfter = (text: string, end: number) => /^\s*([A-Za-z][A-Za-z.'’]*)/.exec(text.slice(end, end + 20))?.[1]?.toLowerCase().replace(/[.'’]+$/, '') ?? '';
const wordBefore = (text: string, start: number) => /([A-Za-z][A-Za-z'’]*)\s*$/.exec(text.slice(Math.max(0, start - 20), start))?.[1]?.toLowerCase() ?? '';

function loneNumbers(text: string): Lone[] {
  const out: Lone[] = [];
  let prevEnd = -100;
  let prevDropped = false;
  LONE_NUMBER_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = LONE_NUMBER_RE.exec(text))) {
    const start = m.index;
    const end = start + m[0].length;
    const plus = m[1] === '+';
    const digits = m[2];
    const after = wordAfter(text, end);
    const before = wordBefore(text, start);
    const gap = text.slice(prevEnd, start);
    let drop = false;
    if (!plus) {
      if (/^(?:19|20)\d\d$/.test(digits)) drop = true; // a year
      else if (UNIT_AFTER.has(after)) drop = true;
      else if (/^[a-z]{3,}s$/.test(after) && !/(?:ss|ous|us|is)$/.test(after) && digits !== '1') drop = true; // "3 dogs", "2 grandkids"
      else if (WORD_BEFORE.has(before)) drop = true;
      else if (/[$£€#]\s*$/.test(text.slice(Math.max(0, start - 2), start))) drop = true;
      // "ages 7 and 9", "2 or 3", "5 4": a number right after a dropped one belongs to it
      else if (prevDropped && start - prevEnd <= 6 && /^\s*(?:and|or|to|&|,|-)?\s*$/i.test(gap)) drop = true;
      // a numbered list: "1) ...", "2 - ..." at the start of a line
      else if (/^\s*[-–)]/.test(text.slice(end, end + 2)) && /(?:^|\n)\s*$/.test(text.slice(Math.max(0, start - 3), start))) drop = true;
    }
    prevEnd = end;
    prevDropped = drop;
    if (!drop) out.push({ start, end, digits, plus });
  }
  return out;
}

/** A plausible phone number from digits read in order. */
function phoneLike(digits: string, plus: boolean): boolean {
  const nanp = (d: string) => d.length === 10 && /^[2-9]\d\d[2-9]\d{6}$/.test(d) && !/^(\d)\1+$/.test(d);
  if (plus) {
    if (digits.startsWith('1')) return digits.length === 11 && nanp(digits.slice(1));
    return digits.length >= 10 && digits.length <= 13 && !digits.startsWith('0');
  }
  if (digits.length === 10) return nanp(digits);
  if (digits.length === 11) return (digits.startsWith('1') && nanp(digits.slice(1))) || /^0[1-9]\d{9}$/.test(digits);
  return false;
}

/**
 * Lone digits spread through the text that spell a phone number when read in order.
 * Needs a "+country" marker, or 5+ lone numbers, or 3-4 groups of 3+ digits ("254 ... 213 ... 6963").
 */
export function scatteredPhone(text: string): HiddenContactMatch[] {
  const lone = loneNumbers(text);
  if (lone.length < 3) return [];
  for (let i = 0; i < lone.length; i++) {
    let digits = '';
    for (let j = i; j < lone.length && digits.length < 13; j++) {
      digits += lone[j].digits;
      const run = lone.slice(i, j + 1);
      if (digits.length < 10 || run.length < 2) continue;
      const plus = run[0].plus;
      if (run.slice(1).some((r) => r.plus)) break;
      const small = run.filter((r) => r.digits.length <= 2).length;
      const groupsOk = plus || run.length >= 5 && small >= 4 || (run.length >= 3 && run.length <= 4 && run.every((r) => r.digits.length >= 3));
      if (!groupsOk || !phoneLike(digits, plus)) continue;
      // the digits really are spread out: not just one written number
      if (text.slice(run[0].start, run[run.length - 1].end).replace(/[\d\s().+-]/g, '').length < 4) continue;
      return run.map((r) => ({ start: r.start, end: r.end, kind: 'phone' as const, scattered: true }));
    }
  }
  return [];
}

// "two5four 213 six9six3", "two five four, two one three...": digits and number words mixed
const NUM_WORDS: Record<string, string> = { zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9' };
const MIXED_RE = /(?:\+\s*)?(?:(?:zero|one|two|three|four|five|six|seven|eight|nine|\d)[\s,.\-_/*]*){7,}/gi;

export function mixedDigitWords(text: string): HiddenContactMatch[] {
  const out: HiddenContactMatch[] = [];
  MIXED_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = MIXED_RE.exec(text))) {
    const s = m[0].replace(/[\s,.\-_/*]+$/, '');
    const parts = s.toLowerCase().match(/zero|one|two|three|four|five|six|seven|eight|nine|\d/g) ?? [];
    const words = parts.filter((p) => p.length > 1).length;
    const digits = parts.map((p) => NUM_WORDS[p] ?? p).join('');
    // both kinds present (only-words is SPELLED_DIGITS_RE's job, only-digits the plain phone rule's)
    if (!words || words === parts.length || digits.length < 10 || digits.length > 13) continue;
    if (!phoneLike(digits, s.startsWith('+')) && !phoneLike(digits.replace(/^1/, ''), false)) continue;
    if (m.index > 0 && /\w/.test(text[m.index - 1])) continue;
    out.push({ start: m.index, end: m.index + s.length, kind: 'phone' });
  }
  return out;
}

// ---------- email hidden in text ----------

const PROVIDERS = ['gmail', 'yahoo', 'hotmail', 'outlook', 'icloud', 'protonmail', 'ymail', 'aol'];
// letters may be broken up by spaces, dots, dashes, stars ("g m a i l", "g.mail", "y-a-h-o-o"), and swapped for lookalikes ("gma1l", "yah00")
const LOOKALIKE: Record<string, string> = { a: 'a@4', o: 'o0', i: 'i1l|!', l: 'l1i|!', e: 'e3', s: 's5$', t: 't7' };
const SEP = String.raw`[\s.\-_*•·]{0,2}`;
const fuzzy = (w: string) => w.split('').map((c) => `[${(LOOKALIKE[c] ?? c).replace(/[|$]/g, '\\$&')}]`).join(SEP);
const PROVIDER_FUZZY_RE = new RegExp(String.raw`(?<![A-Za-z])(?:${PROVIDERS.map(fuzzy).join('|')})(?![A-Za-z])`, 'gi');
const TLD = String.raw`(?:\s*(?:\.|\(dot\)|\[dot\]|\{dot\}|\bdot\b|\s)\s*(?:c\s?o\s?m|n\s?e\s?t|co\s?\.?\s?uk|org))`;
const HANDLE = String.raw`[A-Za-z0-9][A-Za-z0-9._-]{1,29}[A-Za-z0-9]`;
// ordinary words: "my outlook on life", "AOL" (needs a handle or ".com" even when broken up)
const NEEDS_MORE = /^(?:outlook|aol)$/i;

const NOT_HANDLE = new Set(['the', 'and', 'use', 'have', 'got', 'my', 'on', 'or', 'not', 'any', 'old', 'new', 'via', 'through', 'by', 'with', 'like', 'just', 'only', 'from', 'about', 'email', 'mail', 'account', 'address', 'write', 'contact', 'reach', 'me', 'it', 'your', 'a', 'an', 'is', 'at', 'in', 'no', 'dont', "don't", 'never', 'check', 'send', 'yes']);

/**
 * Email addresses broken up or spelled out so the plain email rule misses them:
 * "jo22 g m a i l com", "jo22 on yahoo dot com", "jo22 @ hotmail", "jo_22 gmail",
 * "email me: jo_22", "my email is jo.smith22".
 */
export function hiddenEmail(text: string): HiddenContactMatch[] {
  const out: HiddenContactMatch[] = [];
  PROVIDER_FUZZY_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = PROVIDER_FUZZY_RE.exec(text))) {
    const word = m[0];
    const plain = /^[a-z]+$/i.test(word);
    let start = m.index;
    let end = m.index + word.length;
    const tld = new RegExp('^' + TLD, 'i').exec(text.slice(end));
    if (tld) end += tld[0].length;
    // the handle before it: "jo22 @ gmail", "jo22 at gmail", "jo22 on gmail", "jo_22 gmail"
    const head = new RegExp(String.raw`(${HANDLE})\s*(?:@|\(at\)|\[at\]|\bat\b|\bon\b|\bof\b)?\s*$`, 'i').exec(text.slice(Math.max(0, start - 45), start));
    const handle = head?.[1] ?? '';
    const handleLike = !!handle && !NOT_HANDLE.has(handle.toLowerCase()) && (/[0-9_.]/.test(handle) || /@/.test(head![0]));
    const emailWord = /\b(?:e-?mail|mail|write|contact|reach)\b[^.!?\n]{0,30}$/i.test(text.slice(Math.max(0, start - 45), start));
    if (handleLike) start -= head![0].length;
    // a broken-up or lookalike provider name is a hiding attempt by itself; a plain one needs a handle, a ".com" or "email me"
    const letters = word.replace(/[^a-z]/gi, '');
    const hit = !plain && !NEEDS_MORE.test(letters) ? (letters.length >= 3 && (word.length > 4 || !!tld || handleLike))
      : handleLike || (!!tld && (emailWord || !!handle && !NOT_HANDLE.has(handle.toLowerCase())));
    if (hit) out.push({ start, end, kind: 'email' });
  }
  // "email me: jo_22", "my email is jo.smith22", "e-mail - jsmith1985"
  const EMAIL_WORD_RE = /\be-?mail(?:\s+(?:me|address|addy|is|id))*\s*(?:[:=-]|\bat\b|\bis\b)\s*@?([A-Za-z][A-Za-z0-9._-]{3,30}[A-Za-z0-9])/gi;
  while ((m = EMAIL_WORD_RE.exec(text))) {
    const h = m[1];
    if (NOT_HANDLE.has(h.toLowerCase()) || !/[0-9_.]/.test(h) || /^\d/.test(h)) continue;
    out.push({ start: m.index, end: m.index + m[0].length, kind: 'email' });
  }
  return out;
}

/** Everything in this file, for findContactInfo. */
export function findHiddenContact(text: string): HiddenContactMatch[] {
  return [...scatteredPhone(text), ...mixedDigitWords(text), ...hiddenEmail(text)];
}
