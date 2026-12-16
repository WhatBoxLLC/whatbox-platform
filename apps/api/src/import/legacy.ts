// Extractor for the old AspNetDating sites (old AfterH, HFriends, DateALittle: one schema).
// Reads a restored SQL Server copy of the backup and writes a bundle. Never writes to the source.
//
// Not carried over: passwords (the new platform signs in with an emailed code), real names,
// IP addresses (only the country and network type derived from them, see network.ts), billing details, chat rooms, blogs, ratings, deleted accounts and couple profiles.
import sql from 'mssql';
import { writeFile } from 'node:fs/promises';
import { normalizeImage } from '../photos';
import type { LocalIpIntel } from '../ipintel';
import { deriveNetworks, type IpEntry, RECENT_YEARS } from './network';
import { bump, type BundleInfo, type SrcMember, type SrcPhoto, type SrcRelation, photoPath, prepareBundleDir, writeBundle } from './bundle';
import {
  cleanText, countryCode, isoDate, joinAbout, legacyDrinking, legacyGender, legacyGoal, legacyBodyType, legacyHeight, legacyKids, legacyKidsPlans, legacyEducation, legacyEducationWanted,
  legacySmoking, legacyStatus, legacyAccessibility, legacyStature,
} from './map';

// ProfileQuestions ids, the same on all three sites. Question 20 (and 21 on HFriends) is each site's own.
const Q = { height: 1, bodyType: 3, lookingFor: 4, smoking: 7, drinking: 8, about: 10, meet: 11, education: 15, haveKids: 17, wantKids: 18, q20: 20, q21: 21 };
export type LegacySite = 'afterh' | 'hfriends' | 'datealittle';
export const LEGACY_SITES: LegacySite[] = ['afterh', 'hfriends', 'datealittle'];
const DELETED_FOLDER = 2147483647;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function extractLegacy(site: LegacySite, connectionString: string, outDir: string, opts: { photos?: boolean; ipIntel?: LocalIpIntel } = {}) {
  if (!LEGACY_SITES.includes(site)) throw new Error('Unknown legacy site ' + site);
  await prepareBundleDir(outDir);
  const pool = await new sql.ConnectionPool(connectionString).connect();
  const q = async <T = any>(text: string) => (await pool.request().query(text)).recordset as T[];
  const info: BundleInfo = { source: 'aspnetdating', site, extractedAt: new Date().toISOString(), counts: {}, skipped: {} };
  try {
    const users = await q(`SELECT u_username, u_email, u_gender, u_interested_in, u_birthdate, u_usersince, u_lastonline, u_lastlogin, u_signup_ip,
      u_country, u_state, u_city, u_zip_code, u_latitude, u_longitude, u_deleted, u_spamsuspected FROM Users`);
    const answers = new Map<string, Map<number, string>>();
    for (const a of await q(`SELECT u_username, pq_id, pa_value FROM ProfileAnswers`)) {
      const k = String(a.u_username).toLowerCase();
      (answers.get(k) ?? answers.set(k, new Map()).get(k)!).set(a.pq_id, a.pa_value);
    }
    // "About My Match" questions differ in id per site; each names the question it mirrors.
    const match = new Map<number, number>();
    for (const r of await q(`SELECT pq_id, pq_match_field FROM ProfileQuestions WHERE pq_match_field IS NOT NULL`)) match.set(Number(r.pq_match_field), Number(r.pq_id));
    const ages = new Map<string, { from: number; to: number }>();
    for (const s of await q(`SELECT u_username, ss_agefrom, ss_ageto FROM SavedSearches WHERE ss_agefrom > 0 AND ss_ageto > 0 ORDER BY ss_id`)) {
      ages.set(String(s.u_username).toLowerCase(), { from: s.ss_agefrom, to: s.ss_ageto });
    }

    const members: SrcMember[] = [];
    const keep = new Set<string>();
    const seenEmail = new Set<string>();
    for (const u of users) {
      const uname = String(u.u_username);
      const email = String(u.u_email ?? '').trim().toLowerCase();
      if (u.u_deleted) { bump(info.skipped, 'deleted account'); continue; }
      const gender = legacyGender(u.u_gender);
      if (gender === 'couple') { bump(info.skipped, 'couple profile (not supported yet)'); continue; }
      if (!gender) { bump(info.skipped, 'no gender'); continue; }
      if (!EMAIL_RE.test(email)) { bump(info.skipped, 'no usable email'); continue; }
      if (seenEmail.has(email)) { bump(info.skipped, 'second account with the same email'); continue; }
      seenEmail.add(email);
      const a = answers.get(uname.toLowerCase()) ?? new Map<number, string>();
      const fields: SrcMember['fields'] = {};
      const set = (k: string, v: string | string[] | number | undefined) => { if (v !== undefined) fields[k] = v; };
      if (site === 'afterh') set('hsv_status', legacyStatus(a.get(Q.q20)));
      if (site === 'hfriends') set('accessibility', legacyAccessibility(a.get(Q.q20), a.get(Q.q21)));
      if (site === 'datealittle') { const st = legacyStature(a.get(Q.q20)); set('stature', st.stature); set('dwarfism_type', st.type); }
      set('relationship_goal', legacyGoal(a.get(Q.lookingFor)));
      set('height', legacyHeight(a.get(Q.height)));
      set('body_type', legacyBodyType(a.get(Q.bodyType)));
      const birthAt = isoDate(u.u_birthdate);
      const age = birthAt ? Math.floor((Date.now() - Date.parse(birthAt)) / (365.25 * 86_400_000)) : undefined;
      set('kids', legacyKids(a.get(Q.haveKids), age));
      set('kids_plans', legacyKidsPlans(a.get(Q.haveKids), a.get(Q.wantKids), a.get(match.get(Q.haveKids) ?? -1)));
      set('education', legacyEducation(a.get(Q.education)));
      set('education_wanted', legacyEducationWanted(a.get(match.get(Q.education) ?? -1)));
      set('smoking', legacySmoking(a.get(Q.smoking)));
      set('drinking', legacyDrinking(a.get(Q.drinking)));
      const range = ages.get(uname.toLowerCase());
      const birth = isoDate(u.u_birthdate);
      members.push({
        key: 'legacy:' + uname.toLowerCase(),
        email,
        username: uname,
        gender,
        seeking: [legacyGender(u.u_interested_in)].filter((g): g is NonNullable<typeof g> => !!g),
        birthDate: birth?.slice(0, 10),
        ageMin: range?.from, ageMax: range?.to,
        location: {
          country: countryCode(u.u_country), region: cleanText(u.u_state) || undefined, city: cleanText(u.u_city) || undefined,
          postal: String(u.u_zip_code ?? '').trim() || undefined,
          lat: u.u_latitude || undefined, lng: u.u_longitude || undefined,
        },
        about: joinAbout([a.get(Q.about) ?? ''], a.get(Q.meet)),
        fields,
        // the old join date; without one, the earliest visit we know of (never the import day, so they don't look new)
        createdAt: isoDate(u.u_usersince) ?? [isoDate(u.u_lastlogin), isoDate(u.u_lastonline)].filter(Boolean).sort()[0] ?? new Date(0).toISOString(),
        lastActiveAt: isoDate(u.u_lastonline) ?? isoDate(u.u_lastlogin) ?? isoDate(u.u_usersince) ?? new Date(0).toISOString(),
        flags: u.u_spamsuspected ? ['spam_suspected'] : [],
        photos: [],
      });
      keep.add(uname.toLowerCase());
    }
    const byKey = new Map(members.map((m) => [m.key, m]));
    const key = (u: string) => 'legacy:' + String(u).toLowerCase();

    // Sign-in countries from the old IP log, looked up here; the IPs themselves stay behind.
    if (opts.ipIntel?.ready) {
      // every account counts for spotting shared addresses and sign-up farms, imported or not
      const entries: IpEntry[] = [];
      for (const r of await q(`SELECT u_username, ipl_ip, MAX(ipl_timestamp) at, COUNT(*) n FROM IPLogs GROUP BY u_username, ipl_ip`)) {
        entries.push({ key: key(r.u_username), ip: r.ipl_ip, at: isoDate(r.at), count: r.n });
      }
      for (const u of users) if (u.u_signup_ip) entries.push({ key: key(u.u_username), ip: u.u_signup_ip, at: isoDate(u.u_usersince), signup: true });
      const d = deriveNetworks(entries, opts.ipIntel, new Date());
      bump(info.counts, 'addresses ignored as shared (old servers, proxies)', d.sharedAddresses);
      for (const m of members) {
        const n = d.networks.get(m.key);
        if (n) { m.network = n; bump(info.counts, `members with sign-ins in the last ${RECENT_YEARS} years`); } else bump(info.counts, `members with no sign-in in the last ${RECENT_YEARS} years (not placed)`);
        const s = d.sharedSignup.get(m.key);
        if (s) { m.sharedSignup = s; bump(info.counts, 'members who signed up from an address shared with 2+ others that month'); }
      }
    } else bump(info.skipped, 'sign-in country check (IP database not loaded)');

    // Photos are stored inside the database. Main first, then in upload order.
    const albums = new Map<number, number>((await q(`SELECT pa_id, pa_access FROM PhotoAlbums`)).map((r) => [r.pa_id, r.pa_access]));
    const photoRows = await q(`SELECT p_id, u_username, pa_id, p_approved, p_primary, p_explicit, p_private, p_approvedtimestamp FROM Photos ORDER BY u_username, p_primary DESC, p_id`);
    for (const p of photoRows) {
      const m = byKey.get(key(p.u_username));
      if (!m) { bump(info.skipped, 'photo of a member not imported'); continue; }
      const isPrivate = !!p.p_private || (p.pa_id && (albums.get(p.pa_id) ?? 0) !== 0);
      const hasMain = m.photos.some((x) => x.kind === 'main');
      const kind: SrcPhoto['kind'] = isPrivate || p.p_explicit ? 'private' : !hasMain ? 'main' : 'public';
      const count = m.photos.filter((x) => x.kind === kind).length;
      if (kind !== 'main' && count >= 6) { bump(info.skipped, `${kind} photo over the limit of 6`); continue; }
      if (opts.photos !== false) {
        const row = (await pool.request().input('id', sql.Int, p.p_id).query('SELECT p_image FROM Photos WHERE p_id=@id')).recordset[0];
        try {
          const { data } = await normalizeImage(row.p_image);
          const file = `legacy-${p.p_id}.jpg`;
          await writeFile(photoPath({ dir: outDir }, file), data, { mode: 0o600 });
          m.photos.push({ file, kind, approved: !!p.p_approved, explicit: !!p.p_explicit, createdAt: isoDate(p.p_approvedtimestamp) ?? m.createdAt });
        } catch { bump(info.skipped, 'photo file unreadable'); }
      }
    }

    const relations: SrcRelation[] = [];
    const rel = (type: 'like' | 'favorite' | 'block' | 'view' | 'access', from: string, to: string, at: unknown) => {
      if (keep.has(String(from).toLowerCase()) && keep.has(String(to).toLowerCase()) && String(from).toLowerCase() !== String(to).toLowerCase()) {
        relations.push({ type, from: key(from), to: key(to), at: isoDate(at as Date) ?? info.extractedAt });
      } else bump(info.skipped, `${type} with a member not imported`);
    };
    for (const r of await q(`SELECT i_from_username f, i_to_username t, i_date_posted at FROM Interests`)) rel('like', r.f, r.t, r.at);
    for (const r of await q(`SELECT u_username f, f_username t, f_timestamp at FROM Favourites`)) rel('favorite', r.f, r.t, r.at);
    for (const r of await q(`SELECT bu_userblocker f, bu_blockeduser t, bu_blockdate at FROM BlockedUsers`)) rel('block', r.f, r.t, r.at);
    for (const r of await q(`SELECT pv_viewer f, pv_viewed t, pv_timestamp at FROM ProfileViews`)) rel('view', r.f, r.t, r.at);
    for (const r of await q(`SELECT pa_photoowner f, pa_photoviewer t, pa_dateaccessgranted at FROM PhotoAccess`)) rel('access', r.f, r.t, r.at);
    for (const r of await q(`SELECT m_id, m_from_username f, m_to_username t, m_body, m_timestamp, m_is_read, m_pending_approval, m_from_folder, m_to_folder FROM Messages ORDER BY m_id`)) {
      if (r.m_pending_approval) { bump(info.skipped, 'message never delivered (pending approval)'); continue; }
      if (r.m_from_folder === DELETED_FOLDER && r.m_to_folder === DELETED_FOLDER) { bump(info.skipped, 'message deleted by both people'); continue; }
      const body = cleanText(r.m_body);
      if (!body) { bump(info.skipped, 'empty message'); continue; }
      if (!keep.has(String(r.f).toLowerCase()) || !keep.has(String(r.t).toLowerCase())) { bump(info.skipped, 'message with a member not imported'); continue; }
      relations.push({ type: 'message', id: 'legacy-' + r.m_id, from: key(r.f), to: key(r.t), at: isoDate(r.m_timestamp)!, body, read: !!r.m_is_read });
    }

    info.counts = { ...info.counts, ...countBundle(members, relations) }; // keeps the sign-in check's counts
    await writeBundle(outDir, info, members, relations);
    return info;
  } finally {
    await pool.close();
  }
}

export function countBundle(members: SrcMember[], relations: SrcRelation[]) {
  const c: Record<string, number> = { members: members.length, photos: members.reduce((n, m) => n + m.photos.length, 0) };
  const plural: Record<string, string> = { access: 'private photo access', like: 'likes', favorite: 'favorites', block: 'blocks', view: 'views', message: 'messages' };
  for (const r of relations) bump(c, plural[r.type]);
  return c;
}
