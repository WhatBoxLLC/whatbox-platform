// Extractor for the current AfterH site (SkaDate 10 on Oxwall, MySQL/MariaDB).
// Reads a restored copy of the .sql dump and writes a bundle. Never writes to the source.
//
// SkaDate keeps photo files on the web server (ow_userfiles), not in the database. Pass that
// folder as photosDir to bring photos across; without it members come over without photos.
import mysql from 'mysql2/promise';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { normalizeImage } from '../photos';
import type { LocalIpIntel } from '../ipintel';
import { deriveNetworks, RECENT_YEARS } from './network';
import { bump, type BundleInfo, type SrcMember, type SrcPhoto, type SrcRelation, photoPath, prepareBundleDir, writeBundle } from './bundle';
import { countBundle } from './legacy';
import {
  cleanText, isoDate, joinAbout, looksGenerated, skadateDrinking, skadateGenders, skadateGoal, skadateHeight, skadateInterests,
  skadateSmoking, skadateStatus,
} from './map';

// Profile question names in this SkaDate install (labels from its language tables).
const Q = {
  sex: 'sex', matchSex: 'match_sex', birthdate: 'birthdate', matchAge: 'match_age', relationship: 'relationship',
  aboutMe: 'aboutme', ownWords: '6ed883b3412cab27014a0b68ea32f269', meet: '9f427b5a957edde93cc955fa13971799',
  std: 'field_c8bc1f0f0fd3cff7b2a73ac34d75425a', height: 'field_896bc24ae1d1eb874a3c1709700418d8',
  smoking: '31d5d3d7ff420e340cfe3f17c534eba3', drinking: '6341ee69d879c97cb0c47507a557372c',
  interests: 'a69350b819c8dc1d926cba6b58451f5f',
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function fileIndex(dir: string | undefined): Promise<Map<string, string>> {
  const idx = new Map<string, string>();
  if (!dir) return idx;
  for (const e of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (e.isFile()) idx.set(e.name.toLowerCase(), join(e.parentPath, e.name));
  }
  return idx;
}
/** The biggest copy SkaDate kept: original, then full screen, then the smaller sizes. */
function findFile(idx: Map<string, string>, prefixes: string[]): string | undefined {
  for (const p of prefixes) for (const ext of ['jpg', 'jpeg', 'png', 'gif', 'webp']) {
    const hit = idx.get(`${p}.${ext}`.toLowerCase());
    if (hit) return hit;
  }
  return undefined;
}

export async function extractSkadate(url: string, outDir: string, opts: { photosDir?: string; ipIntel?: LocalIpIntel } = {}) {
  await prepareBundleDir(outDir);
  const db = await mysql.createConnection({ uri: url, dateStrings: false, supportBigNumbers: true, bigNumberStrings: false });
  const q = async <T = any>(text: string) => (await db.query(text))[0] as T[];
  const info: BundleInfo = { source: 'skadate', site: 'afterh', extractedAt: new Date().toISOString(), counts: {}, skipped: {} };
  try {
    const users = await q(`SELECT id, email, username, joinStamp, activityStamp, emailVerify FROM ow_base_user ORDER BY id`);
    const data = new Map<number, Map<string, { t: string; i: number; d: Date | null }>>();
    for (const r of await q(`SELECT userId, questionName, textValue, intValue, dateValue FROM ow_base_question_data`)) {
      (data.get(r.userId) ?? data.set(r.userId, new Map()).get(r.userId)!).set(r.questionName, { t: r.textValue ?? '', i: Number(r.intValue ?? 0), d: r.dateValue });
    }
    const locs = new Map<number, any>();
    for (const r of await q(`SELECT entityId, countryCode, lat, lng, json FROM ow_googlelocation_data WHERE entityType='user'`)) locs.set(r.entityId, r);
    const notApproved = new Set((await q(`SELECT userId FROM ow_base_user_disapprove`)).map((r) => r.userId));
    const suspended = new Set((await q(`SELECT userId FROM ow_base_user_suspend`)).map((r) => r.userId));
    const hasAvatar = new Set((await q(`SELECT userId FROM ow_base_avatar`)).map((r) => r.userId));
    const wrote = new Set((await q(`SELECT DISTINCT senderId FROM ow_mailbox_message WHERE isSystem = 0`)).map((r) => r.senderId));

    const members: SrcMember[] = [];
    const keep = new Set<number>();
    const seenEmail = new Set<string>();
    for (const u of users) {
      const d = data.get(u.id) ?? new Map();
      const email = String(u.email ?? '').trim().toLowerCase();
      const [gender] = skadateGenders(d.get(Q.sex)?.i);
      if (gender === 'couple') { bump(info.skipped, 'couple profile (not supported yet)'); continue; }
      if (!gender) { bump(info.skipped, 'no gender'); continue; }
      if (!EMAIL_RE.test(email)) { bump(info.skipped, 'no usable email'); continue; }
      if (seenEmail.has(email)) { bump(info.skipped, 'second account with the same email'); continue; }
      seenEmail.add(email);
      const fields: SrcMember['fields'] = {};
      const set = (k: string, v: string | string[] | number | undefined) => { if (v !== undefined) fields[k] = v; };
      set('hsv_status', skadateStatus(d.get(Q.std)?.i));
      set('relationship_goal', skadateGoal(d.get(Q.relationship)?.i));
      set('height', skadateHeight(d.get(Q.height)?.i));
      set('smoking', skadateSmoking(d.get(Q.smoking)?.i));
      set('drinking', skadateDrinking(d.get(Q.drinking)?.i));
      set('interests', skadateInterests(d.get(Q.interests)?.i));
      const range = /^(\d+)\s*-\s*(\d+)$/.exec(d.get(Q.matchAge)?.t ?? '');
      const birth = d.get(Q.birthdate)?.d;
      const loc = locs.get(u.id);
      const place = loc ? placeFromGoogle(loc) : {};
      const flags: string[] = [];
      if (notApproved.has(u.id)) flags.push('not_approved');
      if (suspended.has(u.id)) flags.push('suspended');
      // Signups that never really used the site: three or more of these signs.
      const signs = [
        !Number(u.emailVerify),
        Number(u.activityStamp) - Number(u.joinStamp) < 3600,
        !wrote.has(u.id),
        !hasAvatar.has(u.id),
        notApproved.has(u.id),
        d.size < 10,
      ].filter(Boolean).length;
      if (signs >= 3) flags.push('dead_signup');
      const username = String(u.username ?? '');
      members.push({
        key: 'skadate:' + u.id,
        email,
        username,
        usernameGenerated: looksGenerated(username),
        gender,
        seeking: skadateGenders(d.get(Q.matchSex)?.i),
        birthDate: birth && birth.getUTCFullYear() > 1900 ? isoDate(birth)!.slice(0, 10) : undefined,
        ageMin: range ? Number(range[1]) : undefined,
        ageMax: range ? Number(range[2]) : undefined,
        location: place,
        about: joinAbout([d.get(Q.aboutMe)?.t ?? '', d.get(Q.ownWords)?.t ?? ''], d.get(Q.meet)?.t),
        fields,
        createdAt: isoDate(u.joinStamp) ?? isoDate(u.activityStamp) ?? new Date(0).toISOString(), // never the import day
        lastActiveAt: isoDate(u.activityStamp) ?? isoDate(u.joinStamp) ?? info.extractedAt,
        flags,
        photos: [],
      });
      keep.add(u.id);
    }
    const byId = new Map(members.map((m) => [Number(m.key.slice(8)), m]));

    // Oxwall keeps the IP each member joined from (as a number). Only the derived country goes in the bundle.
    if (opts.ipIntel?.ready) {
      let rows: { id: number; joinIp: unknown; joinStamp: number }[] = [];
      try { rows = await q(`SELECT id, joinIp, joinStamp FROM ow_base_user`); } catch { bump(info.skipped, 'sign-in country check (no joinIp column)'); }
      const d = deriveNetworks(rows.map((r) => ({ key: 'skadate:' + r.id, ip: r.joinIp, at: r.joinStamp ? new Date(r.joinStamp * 1000).toISOString() : null, signup: true })), opts.ipIntel, new Date());
      bump(info.counts, 'addresses ignored as shared (old servers, proxies)', d.sharedAddresses);
      for (const r of rows) {
        const m = byId.get(Number(r.id));
        if (!m) continue;
        const n = d.networks.get('skadate:' + r.id);
        if (n) { m.network = n; bump(info.counts, `members with sign-ins in the last ${RECENT_YEARS} years`); } else bump(info.counts, `members with no sign-in in the last ${RECENT_YEARS} years (not placed)`);
        const s = d.sharedSignup.get('skadate:' + r.id);
        if (s) { m.sharedSignup = s; bump(info.counts, 'members who signed up from an address shared with 2+ others that month'); }
      }
    } else bump(info.skipped, 'sign-in country check (IP database not loaded)');

    // Photos: the avatar becomes the main photo, then album photos in upload order.
    const files = await fileIndex(opts.photosDir);
    const addPhoto = async (m: SrcMember, path: string | undefined, file: string, p: Omit<SrcPhoto, 'file'>) => {
      if (!path) { bump(info.skipped, opts.photosDir ? 'photo file not found in the photos folder' : 'photo files not provided'); return; }
      if (p.kind !== 'main' && m.photos.filter((x) => x.kind === p.kind).length >= 6) { bump(info.skipped, `${p.kind} photo over the limit of 6`); return; }
      try {
        const { data } = await normalizeImage(await readFile(path));
        await writeFile(photoPath({ dir: outDir }, file), data, { mode: 0o600 });
        m.photos.push({ file, ...p });
      } catch { bump(info.skipped, 'photo file unreadable'); }
    };
    for (const a of await q(`SELECT id, userId, hash, status FROM ow_base_avatar ORDER BY id`)) {
      const m = byId.get(a.userId);
      if (!m || m.photos.some((x) => x.kind === 'main')) continue;
      const path = findFile(files, [`avatar_original_${a.userId}_${a.hash}`, `avatar_big_${a.userId}_${a.hash}`, `avatar_${a.userId}_${a.hash}`]);
      await addPhoto(m, path, `skadate-avatar-${a.id}.jpg`, { kind: 'main', approved: a.status === 'active', explicit: false, createdAt: m.createdAt });
    }
    for (const p of await q(`SELECT p.id, p.hash, p.status, p.privacy, p.addDatetime, a.userId FROM ow_photo p JOIN ow_photo_album a ON a.id=p.albumId ORDER BY p.id`)) {
      const m = byId.get(p.userId);
      if (!m) { bump(info.skipped, 'photo of a member not imported'); continue; }
      if (p.status === 'blocked') { bump(info.skipped, 'photo blocked on the old site'); continue; }
      const kind: SrcPhoto['kind'] = p.privacy && p.privacy !== 'everybody' ? 'private' : !m.photos.some((x) => x.kind === 'main') ? 'main' : 'public';
      const path = findFile(files, [`photo_original_${p.id}_${p.hash}`, `photo_fullscreen_${p.id}_${p.hash}`, `photo_main_${p.id}_${p.hash}`, `photo_${p.id}_${p.hash}`]);
      await addPhoto(m, path, `skadate-${p.id}.jpg`, { kind, approved: p.status === 'approved', explicit: false, createdAt: isoDate(p.addDatetime) ?? m.createdAt });
    }

    const relations: SrcRelation[] = [];
    const key = (id: number) => 'skadate:' + id;
    const rel = (type: 'like' | 'favorite' | 'block' | 'view', from: number, to: number, at: number | null) => {
      if (keep.has(from) && keep.has(to) && from !== to) relations.push({ type, from: key(from), to: key(to), at: isoDate(at) ?? info.extractedAt });
      else bump(info.skipped, `${type} with a member not imported`);
    };
    for (const r of await q(`SELECT userId, markUserId FROM ow_bookmarks_mark`)) rel('favorite', r.userId, r.markUserId, null);
    for (const r of await q(`SELECT userId, blockedUserId FROM ow_base_user_block`)) rel('block', r.userId, r.blockedUserId, null);
    for (const r of await q(`SELECT userId, partnerId, timestamp FROM ow_winks_winks`)) rel('like', r.userId, r.partnerId, r.timestamp);
    for (const r of await q(`SELECT guestId, userId, visitTimestamp FROM ow_ocsguests_guest`)) rel('view', r.guestId, r.userId, r.visitTimestamp);
    for (const r of await q(`SELECT id, senderId, recipientId, timeStamp, text, recipientRead, isSystem FROM ow_mailbox_message ORDER BY id`)) {
      if (r.isSystem || /^\s*\{/.test(r.text ?? '')) { bump(info.skipped, 'system message (wink, gift...)'); continue; }
      const body = cleanText(r.text);
      if (!body) { bump(info.skipped, 'empty message'); continue; }
      if (!keep.has(r.senderId) || !keep.has(r.recipientId)) { bump(info.skipped, 'message with a member not imported'); continue; }
      relations.push({ type: 'message', id: 'skadate-' + r.id, from: key(r.senderId), to: key(r.recipientId), at: isoDate(Number(r.timeStamp))!, body, read: !!r.recipientRead });
    }

    info.counts = { ...info.counts, ...countBundle(members, relations) }; // keeps the sign-in check's counts
    await writeBundle(outDir, info, members, relations);
    return info;
  } finally {
    await db.end();
  }
}

/** Town, region and postcode from the Google geocode SkaDate saved. The street address is dropped. */
function placeFromGoogle(loc: { countryCode: string; lat: string | number; lng: string | number; json: string }) {
  let comps: { short_name: string; long_name: string; types: string[] }[] = [];
  try { comps = JSON.parse(loc.json)?.address_components ?? []; } catch { /* keep coordinates only */ }
  const get = (t: string, short = false) => { const c = comps.find((x) => x.types?.includes(t)); return c ? (short ? c.short_name : c.long_name) : undefined; };
  return {
    country: (loc.countryCode || get('country', true) || '').toUpperCase() || undefined,
    region: get('administrative_area_level_1', true),
    city: get('locality') ?? get('postal_town') ?? get('administrative_area_level_2'),
    postal: get('postal_code'),
    lat: Number(loc.lat) || undefined,
    lng: Number(loc.lng) || undefined,
  };
}
