// Loads one or more bundles into ONE site's database, with that site's own key and photo container.
//
// - Members found in more than one bundle (same email) become one member. The first bundle
//   given wins for profile answers; the others fill gaps. Joined = earliest, last active = latest.
// - Safe to run again: ids come from a keyed hash of the email, so a re-run updates the same
//   records instead of adding copies. A member who has signed in on the new site since the last
//   run keeps what they changed (only new relations are added).
// - Someone who already joined the new site with the same email is never overwritten: their old
//   likes, messages and so on are attached to their new account, nothing else.
// - Nothing about members is logged: the report has counts only.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {
  findContactInfo, flagMember, type Gender, memberFlags, type MemberNetwork, type NicheFlag, riskConfidence, riskFlags, riskKey, riskReasons, type GeoPlace, type GeoProvider, isGender, type Member, type ModerationItem, type Photo, type PhotoKind,
  type PhotoStore, type ProfileFieldDef, type Site, type SiteCrypto, type SiteRepo, PHOTO_LIMITS, unitsForCountry,
} from '@whatbox/core';
import { type Bundle, bump, photoPath, type SrcLocation, type SrcMember, type SrcPhoto } from './bundle';
import { displayNameFrom, seekingFor } from './map';

export const IMPORT_ID_PREFIX = 'm_imp_';

export interface MergedMember {
  email: string;
  sources: string[]; // bundle sources, in priority order
  keys: string[]; // every source key that points at this person
  m: SrcMember; // merged view
  photos: { bundle: Bundle; photo: SrcPhoto }[];
}

const has = (v: unknown) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length);
const minIso = (a: string, b: string) => (a < b ? a : b);
const maxIso = (a: string, b: string) => (a > b ? a : b);

/** Groups members by email across bundles. Bundles are in priority order (newest system first). */
export function mergeMembers(bundles: Bundle[]): MergedMember[] {
  const byEmail = new Map<string, MergedMember>();
  for (const b of bundles) {
    for (const src of b.members) {
      const email = src.email.trim().toLowerCase();
      const cur = byEmail.get(email);
      const photos = src.photos.map((photo) => ({ bundle: b, photo }));
      if (!cur) {
        byEmail.set(email, { email, sources: [b.info.source], keys: [src.key], m: structuredClone(src), photos });
        continue;
      }
      const m = cur.m;
      cur.keys.push(src.key);
      if (!cur.sources.includes(b.info.source)) cur.sources.push(b.info.source);
      for (const [k, v] of Object.entries(src.fields)) if (!has(m.fields[k]) && has(v)) m.fields[k] = v;
      if (!m.gender && src.gender) m.gender = src.gender;
      if (!m.seeking.length) m.seeking = src.seeking;
      if (!m.birthDate) m.birthDate = src.birthDate;
      if (m.ageMin === undefined) { m.ageMin = src.ageMin; m.ageMax = src.ageMax; }
      if (!m.location.city && !m.location.lat && !m.location.postal) m.location = src.location;
      if (!m.about) m.about = src.about;
      // A name the member chose on one site beats one the other site made up.
      if (!m.username || (m.usernameGenerated && src.username && !src.usernameGenerated)) {
        m.username = src.username; m.usernameGenerated = src.usernameGenerated;
      }
      // Someone counts as a dead signup only if they never used ANY of the old sites.
      const dead = m.flags.includes('dead_signup') && src.flags.includes('dead_signup');
      m.createdAt = minIso(m.createdAt, src.createdAt);
      m.lastActiveAt = maxIso(m.lastActiveAt, src.lastActiveAt);
      m.flags = [...new Set([...m.flags, ...src.flags])].filter((f) => f !== 'dead_signup' || dead);
      m.network = mergeNetworks(m.network, src.network);
      if (src.sharedSignup) m.sharedSignup = Math.max(m.sharedSignup ?? 0, src.sharedSignup);
      cur.photos.push(...photos);
    }
  }
  return [...byEmail.values()];
}

/** Picks up to 1 main, 6 public and 6 private. A second "main" becomes public. Same image twice is kept once. */
export function choosePhotos<T extends { photo: SrcPhoto; hash: string }>(list: T[]): (T & { kind: PhotoKind })[] {
  const out: (T & { kind: PhotoKind })[] = [];
  const seen = new Set<string>();
  const count = (k: PhotoKind) => out.filter((p) => p.kind === k).length;
  for (const p of list) {
    if (seen.has(p.hash)) continue;
    let kind = p.photo.kind;
    if (kind === 'main' && count('main') >= 1) kind = 'public';
    if (count(kind) >= PHOTO_LIMITS[kind]) continue;
    seen.add(p.hash);
    out.push({ ...p, kind });
  }
  return out;
}

/** Only answers this site has a field for, and only options that field offers. */
export function keepFields(defs: ProfileFieldDef[], fields: SrcMember['fields']): Member['fields'] {
  const out: Member['fields'] = {};
  for (const def of defs) {
    const v = fields[def.key];
    if (!has(v)) continue;
    if (def.type === 'select' && typeof v === 'string' && def.options?.includes(v)) out[def.key] = v;
    else if (def.type === 'multiselect' && Array.isArray(v)) {
      const ok = v.filter((x) => def.options?.includes(x));
      if (ok.length) out[def.key] = ok;
    } else if ((def.type === 'height' || def.type === 'number') && typeof v === 'number') out[def.key] = v;
    else if (def.type === 'text' && typeof v === 'string') out[def.key] = v;
  }
  return out;
}

export async function resolvePlace(geo: GeoProvider, loc: SrcLocation): Promise<GeoPlace | null> {
  if (loc.country && loc.postal) { const p = await geo.postal(loc.country, loc.postal); if (p) return p; }
  if (loc.lat && loc.lng && Math.abs(loc.lat) <= 90 && Math.abs(loc.lng) <= 180) { const p = await geo.nearest(loc.lat, loc.lng); if (p) return p; }
  if (loc.city) { const [p] = await geo.search(loc.country, loc.city, 1); if (p) return p; }
  return null;
}

export interface LoadDeps {
  site: Site;
  repo: SiteRepo;
  crypto: SiteCrypto;
  geo: GeoProvider;
  photos?: PhotoStore; // without it, photos are counted but not copied
  now: Date;
  dryRun: boolean;
  /** Signups that never used the old site: flag them for review (default), suspend them, or leave them out. */
  deadSignups?: 'flag' | 'suspend' | 'remove';
}

export interface LoadReport {
  site: string;
  dryRun: boolean;
  bundles: { source: string; members: number }[];
  members: Record<string, number>;
  photos: Record<string, number>;
  relations: Record<string, number>;
  moderation: number;
  /** Niche review flags by reason (DateALittle, HFriends). */
  niche: Record<string, number>;
}

const short = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 24);

export async function loadBundles(bundles: Bundle[], d: LoadDeps): Promise<LoadReport> {
  for (const b of bundles) {
    if (b.info.site !== d.site.slug) throw new Error(`This bundle is for "${b.info.site}", not "${d.site.slug}". Sites never share data.`);
  }
  const at = d.now.toISOString();
  const year = d.now.getUTCFullYear();
  const report: LoadReport = {
    site: d.site.slug, dryRun: d.dryRun, bundles: bundles.map((b) => ({ source: b.info.source, members: b.members.length })),
    members: {}, photos: {}, relations: {}, moderation: 0, niche: {},
  };
  const idByKey = new Map<string, string>();
  const moderation: ModerationItem[] = [];
  const niche: { memberId: string; f: NicheFlag }[] = [];
  const flagItem = (memberId: string, refId: string, kind: ModerationItem['kind'], summary: string, reason: string, createdAt = at) =>
    moderation.push({ id: 'mod_imp_' + short(`${kind}:${refId}:${reason}`), kind, refId, memberId, summary, reasons: [reason], status: 'pending', createdAt });

  for (const g of mergeMembers(bundles)) {
    const emailHash = await d.crypto.lookupHash(g.email);
    const existing = await d.repo.findMemberByHash('email', emailHash);
    if (g.sources.length > 1) bump(report.members, 'in more than one old database (merged)');
    if (existing && !existing.imported) {
      for (const k of g.keys) idByKey.set(k, existing.id);
      bump(report.members, 'already joined the new site (kept as is, history attached)');
      continue;
    }
    const id = existing?.id ?? IMPORT_ID_PREFIX + (await d.crypto.lookupHash('import-member:' + g.email)).slice(0, 24);
    for (const k of g.keys) idByKey.set(k, id);
    if (existing?.imported && existing.lastActiveAt > existing.imported.at) {
      bump(report.members, 'used the new site since the last run (profile kept)');
      continue;
    }
    const src = g.m;
    const dead = src.flags.includes('dead_signup');
    if (dead) bump(report.members, 'never used the old site (signed up and left)');
    if (dead && d.deadSignups === 'remove') {
      for (const k of g.keys) idByKey.delete(k); // their likes and messages go too
      if (existing && !d.dryRun) {
        for (const p of await d.repo.listPhotos(existing.id)) if (p.blobKey) await d.photos?.delete(d.site, p.blobKey);
        await d.repo.deleteMember(existing.id);
      }
      bump(report.members, existing ? 'removed (never used the old site)' : 'left out (never used the old site)');
      continue;
    }
    // A made-up name is not shown: the member picks one at first sign-in.
    const displayName = src.usernameGenerated ? '' : displayNameFrom(src.username);
    if (!displayName) bump(report.members, 'old site made up their username (picks a name at first sign-in)');
    const gender: Gender = src.gender && isGender(src.gender) ? src.gender : 'woman';
    const place = await resolvePlace(d.geo, src.location);
    if (!place) bump(report.members, 'no usable location (asked on first sign-in)');
    const birthYear = src.birthDate ? Number(src.birthDate.slice(0, 4)) : NaN;
    const age = year - birthYear;
    const ageOk = Number.isFinite(age) && age >= 18 && age <= 100;
    if (!ageOk) bump(report.members, 'no usable birth date (asked on first sign-in)');
    let ageMin = src.ageMin ?? (ageOk ? age - 10 : 25);
    let ageMax = src.ageMax ?? (ageOk ? age + 10 : 50);
    ageMin = Math.min(99, Math.max(18, ageMin)); ageMax = Math.min(99, Math.max(18, ageMax));
    if (ageMin > ageMax) [ageMin, ageMax] = [ageMax, ageMin];
    const fields = keepFields(d.site.fields, src.fields);
    const missingRequired = d.site.fields.some((f) => f.required && !has(fields[f.key]));
    if (missingRequired) bump(report.members, 'missing a required answer (asked on first sign-in)');
    const member: Member = {
      ...(existing ?? {}),
      id,
      displayName,
      emailHash,
      emailEnc: existing?.emailEnc ?? await d.crypto.encrypt(g.email),
      verifiedAt: src.createdAt,
      // Incomplete profiles go through profile setup when the member first signs in.
      profileComplete: !!displayName && !!place && ageOk && !missingRequired && src.gender !== null,
      birthYear: ageOk ? birthYear : year - 30,
      gender,
      seeking: seekingFor(gender, src.seeking),
      ageMin, ageMax,
      city: place?.name ?? '', region: place?.region ?? '', country: place?.country ?? src.location.country ?? '',
      postal: place?.postal ?? '', lat: place?.lat ?? 0, lng: place?.lng ?? 0,
      units: existing?.units ?? (place ? unitsForCountry(place.country) : undefined),
      about: src.about,
      fields,
      status: dead && d.deadSignups === 'suspend' ? 'suspended' : existing?.status ?? 'active',
      tier: existing?.tier ?? 'free',
      hideExplicit: existing?.hideExplicit ?? true,
      createdAt: src.createdAt,
      lastActiveAt: src.lastActiveAt,
      imported: { sources: g.sources, at },
    };
    bump(report.members, existing ? 'updated from an earlier run' : 'new');
    if (!member.profileComplete) bump(report.members, 'incomplete (finish profile on first sign-in)');
    if (!d.dryRun) await d.repo.saveMember(member);

    if (src.flags.includes('not_approved')) flagItem(id, id, 'profile', 'Imported member: was waiting for approval on the old site', 'not approved on the old site');
    if (src.flags.includes('spam_suspected')) flagItem(id, id, 'profile', 'Imported member: flagged as possible spam on the old site', 'spam suspected on the old site');
    if (dead && d.deadSignups !== 'suspend') flagItem(id, id, 'profile', 'Imported member: signed up on the old site but never used it (possible bot)', 'never used the old site');
    if (src.flags.includes('suspended')) flagItem(id, id, 'profile', 'Imported member: was suspended on the old site', 'suspended on the old site');
    if (member.about && findContactInfo(member.about).length) flagItem(id, id, 'profile', member.about.slice(0, 280), 'contact info in profile');
    // Niche sites: answers that don't add up (e.g. "no dwarfism" at 3'4"), fetish or "third" wording. Review only.
    for (const f of memberFlags(d.site, member)) { niche.push({ memberId: id, f }); bump(report.niche, f.reason); }

    // Photos
    const withHash: { bundle: Bundle; photo: SrcPhoto; hash: string; data: Buffer }[] = [];
    for (const p of g.photos) {
      try {
        const data = await readFile(photoPath(p.bundle, p.photo.file));
        withHash.push({ ...p, data, hash: createHash('sha256').update(data).digest('hex') });
      } catch { bump(report.photos, 'file missing from bundle'); }
    }
    const picked = choosePhotos(withHash);
    if (withHash.length > picked.length) bump(report.photos, 'duplicate or over the limit', withHash.length - picked.length);
    let sort = 0;
    for (const p of picked) {
      const photoId = 'ph_imp_' + short(id + ':' + p.hash);
      const blobKey = `${id}/${photoId}`;
      const explicitBlocked = p.photo.explicit && !d.site.settings.explicitPhotosAllowed;
      const approved = p.photo.approved && !p.photo.explicit;
      const photo: Photo = {
        id: photoId, memberId: id, kind: p.photo.explicit ? 'private' : p.kind,
        rating: p.photo.explicit ? (explicitBlocked ? 'suggestive' : 'explicit') : 'safe',
        status: approved ? 'approved' : 'pending', blobKey, sort: p.kind === 'main' ? 0 : p.kind === 'public' ? 1 + sort : 10 + sort,
        createdAt: p.photo.createdAt,
      };
      sort++;
      if (!approved) flagItem(id, photoId, 'photo', p.photo.explicit ? 'Imported photo marked explicit on the old site' : 'Imported photo not yet approved on the old site', 'imported photo needs review', p.photo.createdAt);
      if (!d.dryRun) {
        if (d.photos) await d.photos.put(d.site, blobKey, p.data, 'image/jpeg');
        else { bump(report.photos, 'not copied (no photo storage configured)'); continue; }
        await d.repo.savePhoto(photo);
      }
      bump(report.photos, approved ? 'approved' : 'waiting for review');
    }
  }

  // Likes, favorites, blocks, views, private photo access, messages
  for (const b of bundles) {
    for (const r of b.relations) {
      const from = idByKey.get(r.from), to = idByKey.get(r.to);
      if (!from || !to || from === to) { bump(report.relations, `${r.type} skipped (member not imported)`); continue; }
      bump(report.relations, r.type === 'access' ? 'private photo access' : r.type + 's');
      if (d.dryRun) continue;
      switch (r.type) {
        case 'like': await d.repo.addLike({ fromId: from, toId: to, at: r.at }); break;
        case 'favorite': await d.repo.setFavorite({ fromId: from, toId: to, at: r.at }, true); break;
        case 'block': await d.repo.addBlock({ blockerId: from, blockedId: to, at: r.at }); break;
        case 'view': await d.repo.recordView({ viewerId: from, viewedId: to, at: r.at }); break;
        case 'access': await d.repo.saveAccess({ ownerId: from, viewerId: to, status: 'granted', updatedAt: r.at }); break;
        case 'message':
          await d.repo.saveMessage({
            id: 'msg_imp_' + short(r.id), fromId: from, toId: to, body: r.body, flags: [], held: false, senderTier: 'free',
            at: r.at, readAt: r.read ? r.at : undefined,
          });
          break;
      }
    }
  }

  report.moderation = moderation.length;
  if (!d.dryRun) for (const item of moderation) {
    const prior = await d.repo.getModeration(item.id);
    if (!prior) await d.repo.saveModeration(item); // a moderator's earlier decision stays
  }
  if (!d.dryRun) for (const n of niche) await flagMember(d.repo, n.memberId, n.f, at);
  return report;
}

/** Adds up sign-in countries from more than one source (AfterH: SkaDate and the older site). */
export function mergeNetworks(a?: MemberNetwork, b?: MemberNetwork): MemberNetwork | undefined {
  if (!a || !b) return a ?? b;
  const by = new Map(a.countries.map((c) => [c.code, { ...c }]));
  for (const c of b.countries) {
    const cur = by.get(c.code);
    if (!cur) by.set(c.code, { ...c });
    else { cur.count += c.count; if (c.lastAt > cur.lastAt) cur.lastAt = c.lastAt; }
  }
  const hosting = [a.hosting, b.hosting].filter((h): h is NonNullable<typeof h> => !!h).sort((x, y) => y.lastAt.localeCompare(x.lastAt))[0];
  const torAt = [a.torAt, b.torAt].filter(Boolean).sort().pop();
  return { countries: [...by.values()].sort((x, y) => y.count - x.count), ...(hosting ? { hosting } : {}), ...(torAt ? { torAt } : {}) };
}

export interface RiskCheckReport {
  site: string;
  dryRun: boolean;
  members: Record<string, number>;
  /** Flagged members by the country they signed in from (counts only). */
  flaggedFrom: Record<string, number>;
}

/**
 * One-time clean-up: compares where old-site members signed in from with the country on their
 * profile here, and puts the ones that don't fit in the moderation queue ("Sign-in location").
 * Changes nothing else: no profile text, no status, nobody suspended. The sign-in countries are
 * used for the check and not stored on the member. Safe to repeat: an item is raised once per
 * member, and "Looks fine" or an open item is respected.
 */
export async function riskCheckImported(bundles: Bundle[], d: Pick<LoadDeps, 'site' | 'repo' | 'crypto' | 'now' | 'dryRun'>): Promise<RiskCheckReport> {
  for (const b of bundles) {
    if (b.info.site !== d.site.slug) throw new Error(`This bundle is for "${b.info.site}", not "${d.site.slug}". Sites never share data.`);
  }
  const report: RiskCheckReport = { site: d.site.slug, dryRun: d.dryRun, members: {}, flaggedFrom: {} };
  const at = d.now.toISOString();
  for (const g of mergeMembers(bundles)) {
    const m = await d.repo.findMemberByHash('email', await d.crypto.lookupHash(g.email));
    if (!m) { bump(report.members, 'not on the site'); continue; }
    bump(report.members, 'checked');
    if (!g.m.network?.countries.length) bump(report.members, 'no recent sign-in to place (name and profile text still checked)');
    if (!m.country) bump(report.members, 'no country on their profile yet');
    // new-site sign-ins count too: someone seen at home here is not flagged for old travel
    const risk = { ...m.risk, sharedSignup: g.m.sharedSignup || undefined };
    const view = { country: m.country, network: mergeNetworks(g.m.network, m.network), about: m.about, displayName: m.displayName, imported: m.imported, risk };
    const all = riskFlags(view), flags = all.filter((f) => f.review);
    const key = riskKey(view);
    const id = 'mod_imp_risk_' + short(m.id);
    // an item this check (or a sign-in) raised earlier and still waiting: re-score it with today's rules
    const openId = m.risk?.openItemId ?? id;
    const open = await d.repo.getModeration(openId);
    const waiting = open?.kind === 'risk' && open.status === 'pending' ? open : null;
    if (!key) {
      if (waiting) {
        bump(report.members, 'cleared automatically (only old or proxy addresses behind the flag)');
        if (!d.dryRun) {
          await d.repo.saveModeration({ ...waiting, status: 'approved', decidedAt: at, decidedBy: 'automatic re-check' });
          await d.repo.saveMember({ ...m, risk: { ...risk, openItemId: undefined } });
        }
      } else bump(report.members, all.length ? 'fits their profile (minor hints only, not queued)' : 'fits their profile');
      continue;
    }
    if (key === m.risk?.clearedKey && !waiting) { bump(report.members, 'already marked fine'); continue; }
    if (!waiting && open && open.status !== 'pending') { bump(report.members, 'already decided'); continue; }
    const confidence = riskConfidence(all) ?? 'low';
    bump(report.members, `queued: ${confidence} confidence`);
    for (const f of flags) bump(report.members, `flag: ${riskReasons([f])[0]}`);
    if (flags.some((f) => f.code === 'country_mismatch')) for (const c of g.m.network?.countries ?? []) if (c.code !== m.country) report.flaggedFrom[c.code] = (report.flaggedFrom[c.code] ?? 0) + 1;
    if (d.dryRun) continue;
    await d.repo.saveModeration({
      ...(waiting ?? { id, kind: 'risk' as const, refId: m.id, memberId: m.id, status: 'pending' as const, createdAt: at }),
      reasons: [...riskReasons(all), 'old site'], confidence,
      summary: `From the old site's records: ${flags.map((f) => f.text).join(' ')}`,
    });
    await d.repo.saveMember({ ...m, risk: { ...risk, openItemId: waiting?.id ?? id } });
  }
  return report;
}

/** Answers `fill-answers` brings back from the old sites. Only ones the first import left behind (Body type; Dec 15
 *  2026: Plans for kids, Education and Education I'd like in a partner). */
export const FILL_KEYS = ['body_type', 'kids_plans', 'education', 'education_wanted'];

export interface FillReport { site: string; dryRun: boolean; members: Record<string, number>; answers: Record<string, number> }

/**
 * One-time back-fill: gives members who came from the old sites the answers the first import left behind (Body type,
 * Dec 15 2026). Only fills a question the member has left empty here, so nothing a member or an admin set is changed,
 * including members who have signed in since. Touches nothing else on the profile. Safe to repeat.
 */
export async function fillAnswers(bundles: Bundle[], d: Pick<LoadDeps, 'site' | 'repo' | 'crypto' | 'dryRun'>, keys = FILL_KEYS): Promise<FillReport> {
  for (const b of bundles) {
    if (b.info.site !== d.site.slug) throw new Error(`This bundle is for "${b.info.site}", not "${d.site.slug}". Sites never share data.`);
  }
  const report: FillReport = { site: d.site.slug, dryRun: d.dryRun, members: {}, answers: {} };
  const defs = d.site.fields.filter((f) => keys.includes(f.key));
  if (!defs.length) { bump(report.members, 'the site has none of these questions (nothing to do)'); return report; }
  for (const g of mergeMembers(bundles)) {
    const old = keepFields(defs, g.m.fields);
    if (!Object.keys(old).length) { bump(report.members, 'no answer on the old site'); continue; }
    const m = await d.repo.findMemberByHash('email', await d.crypto.lookupHash(g.email));
    if (!m) { bump(report.members, 'not on the site'); continue; }
    const add = Object.fromEntries(Object.entries(old).filter(([k]) => !has(m.fields[k])));
    if (!Object.keys(add).length) { bump(report.members, 'already answered here (kept)'); continue; }
    for (const [k, v] of Object.entries(add)) bump(report.answers, `${k}: ${v}`);
    bump(report.members, 'filled');
    if (!d.dryRun) await d.repo.saveMember({ ...m, fields: { ...m.fields, ...add } });
  }
  return report;
}

/** Removes every imported member (and, through the database, their photos, likes and messages). Demo and real sign-ups are untouched. */
export async function removeImported(repo: SiteRepo, site: Site, photos: PhotoStore | undefined, dryRun: boolean) {
  let removed = 0;
  const ids: string[] = [];
  for (let offset = 0; ; offset += 500) {
    const { rows } = await repo.listAllMembers(500, offset);
    ids.push(...rows.filter((m) => m.id.startsWith(IMPORT_ID_PREFIX) && m.imported).map((m) => m.id));
    if (rows.length < 500) break;
  }
  for (const id of ids) {
    if (!dryRun) {
      for (const p of await repo.listPhotos(id)) if (p.blobKey) await photos?.delete(site, p.blobKey);
      await repo.deleteMember(id);
    }
    removed++;
  }
  return { site: site.slug, dryRun, removed };
}
