// Helpers for the public "Report content" (removal request) form: finding the member and photo a
// request is about, so the admin sees the photo itself, and spotting bot submissions.
import { randomName } from './network-risk';

/** What a request's "Where" and details point at: member ids, photo ids and display names to look up. */
export interface TakedownLookups { memberIds: string[]; photoIds: string[]; names: string[] }

const MEMBER_ID = /\bm_[0-9a-f]{24}\b/g;
const PHOTO_ID = /\bph_[0-9a-f]{24}\b/g;
// Profile links in the member app: app.<site>/member/<id>. Imported members keep other id shapes.
const MEMBER_LINK = /\/member\/([A-Za-z0-9_-]{3,64})/g;
const STOP = new Set(['the', 'and', 'profile', 'member', 'photo', 'photos', 'picture', 'pictures', 'pic', 'pics', 'user', 'username', 'name', 'named', 'called', 'https', 'http', 'www', 'com', 'net', 'org', 'app', 'site', 'page', 'her', 'his', 'their', 'from', 'with', 'this', 'that', 'there', 'here', 'main', 'private', 'public']);

/** Pulls likely member ids, photo ids and display names out of what the requester typed. */
export function takedownLookups(where: string, details: string): TakedownLookups {
  const text = `${where}\n${details}`;
  const memberIds = new Set<string>(text.match(MEMBER_ID) ?? []);
  for (const m of text.matchAll(MEMBER_LINK)) memberIds.add(m[1]);
  const photoIds = new Set<string>(text.match(PHOTO_ID) ?? []);
  // Photo file links hold "<memberId>/<photoId>" (blob key), so a pasted image link finds both.
  for (const m of text.matchAll(/\/([A-Za-z0-9_-]{3,64})\/(ph_[A-Za-z0-9_-]{3,64}?)(?=\.(?:jpe?g|png|webp)\b|[?#\s]|$)/g)) { memberIds.add(m[1]); photoIds.add(m[2]); }

  // Names: anything quoted, the whole "Where" when it is short, then its single words.
  const names: string[] = [];
  const add = (s: string) => {
    const n = s.trim().replace(/^[@#]/, '').replace(/[.,;:!?)]+$/, '');
    if (n.length < 2 || n.length > 40 || STOP.has(n.toLowerCase()) || /^https?:/i.test(n) || /^(m|ph)_[0-9a-f]{24}$/.test(n)) return;
    if (!names.some((x) => x.toLowerCase() === n.toLowerCase())) names.push(n);
  };
  for (const m of text.matchAll(/["“”'‘’]([^"“”'‘’\n]{2,40})["“”'‘’]/g)) add(m[1]);
  const w = where.replace(/https?:\/\/\S+/g, ' ').trim();
  if (w && w.length <= 40) add(w);
  for (const tok of w.split(/[\s,;:()"“”]+/)) if (tok.length >= 3) add(tok);
  return { memberIds: [...memberIds].slice(0, 5), photoIds: [...photoIds].slice(0, 10), names: names.slice(0, 8) };
}

/** "IXudHXWDSqIGQdEsdmD": letters in a random mix of upper and lower case, as bots fill forms. */
function mixedCaseNoise(tok: string): boolean {
  const s = tok.replace(/[^A-Za-z]/g, '');
  if (s.length < 10) return false;
  const interiorUpper = (s.slice(1).match(/[A-Z]/g) ?? []).length;
  const switches = (s.match(/[a-z][A-Z]|[A-Z]{2}[a-z]/g) ?? []).length;
  const upperShare = (s.match(/[A-Z]/g) ?? []).length / s.length;
  return interiorUpper >= 4 && switches >= 3 && upperShare > 0.2 && upperShare < 0.85;
}

function looksRandom(text: string): boolean {
  const toks = text.split(/\s+/).filter(Boolean);
  if (!toks.length) return false;
  const noisy = toks.filter((t) => mixedCaseNoise(t) || (t.replace(/[^A-Za-z]/g, '').length >= 8 && !!randomName(t)));
  return noisy.length > 0 && noisy.length >= toks.length / 2;
}

/**
 * Signs a request came from a bot rather than a person. The items still reach the queue (a person
 * decides), marked "Looks like spam" with these reasons.
 */
export function takedownSpamHints(input: { name: string; where: string; details: string }): string[] {
  const out: string[] = [];
  if (looksRandom(input.details)) out.push('the description is random letters');
  else if (!/\s/.test(input.details)) out.push('the description is a single word');
  if (input.name && looksRandom(input.name)) out.push('the name is random letters');
  if (input.where && looksRandom(input.where)) out.push('"Where" is random letters');
  return out;
}
