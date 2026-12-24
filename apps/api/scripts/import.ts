// Member import from the old sites. Two steps, so the old databases never need to be reachable
// from Azure and the new database never needs to be reachable from wherever the backups are restored:
//
//   extract  reads a restored backup and writes a bundle folder (see src/import/bundle.ts)
//     npm run import -w @whatbox/api -- extract-legacy  --site afterh --out <dir>     (SOURCE_MSSQL=<connection string>)
//     npm run import -w @whatbox/api -- extract-skadate --out <dir> [--photos <ow_userfiles dir>]  (SOURCE_MYSQL=mysql://...)
//
//   load     writes bundles into ONE site's database (first bundle wins for profile answers)
//     npm run import -w @whatbox/api -- load --site afterh --bundle <skadate dir> --bundle <legacy dir> [--dry-run]
//
//   remove   deletes every imported member on a site (not demo data, not real sign-ups)
//     npm run import -w @whatbox/api -- remove --site afterh [--dry-run]
//
//   risk-check  one-time clean-up: queues members whose old-site sign-in countries don't fit the
//     country on their profile ("Sign-in location" in Moderation). Changes nothing else.
//     npm run import -w @whatbox/api -- risk-check --site afterh --bundle <dir> [--bundle <dir>] [--dry-run]
//   fill-answers  one-time back-fill (Dec 15 2026): gives old-site members the Body type, Plans for kids, Education
//     and "Education I'd like in a partner" answers the first import
//     left behind. Only fills empty answers, changes nothing else, and members who signed in since are included.
//     npm run import -w @whatbox/api -- fill-answers --site hfriends --bundle <dir> [--dry-run]
//   apply-rules  one-time clean-up with today's rules (Dec 2026): suspends active members who signed in
//     from a high-risk country (or whose old-site records or profile country say so), and approves waiting
//     photos that pass WhatBox AI (unchecked ones are checked now). No bundle needed. Try --dry-run first.
//     npm run import -w @whatbox/api -- apply-rules --site afterh [--dry-run] [--profile-country false]
//   score-photos  one-time (Dec 2026): professional-photo score and picture fingerprint for photos uploaded
//     before the fake-profile checks, then queues members who now look fake. Try --dry-run first (counts + cost).
//     npm run import -w @whatbox/api -- score-photos --site afterh [--dry-run]
//   stature-photos  DateALittle (Dec 2026): WhatBox AI looks at each main/public photo for a little-person look and
//     saves the answer (the dry run does too, so apply doesn't pay twice), then members whose photos show an
//     average-height person and none a little person go to the review queue (apply only).
//     npm run import -w @whatbox/api -- stature-photos --site datealittle [--recheck true] [--dry-run]
//   recheck-flags  re-runs today's possible-scammer hints on every active member (e.g. after a new scam
//     phrase is added) and queues the ones that now qualify. No AI calls. Try --dry-run first. The report also lists
//     display names with a first + last name or an old-fashioned first name (Dec 21 2026 name hints).
//     npm run import -w @whatbox/api -- recheck-flags --site afterh [--dry-run]
//   niche-rules  DateALittle/HFriends (Dec 2026): where recent sign-ups come from (counts only), then the gawker
//     rules over every active member: hard rules suspend ("midget", devotee wording, a height far above the stated
//     condition); review flags queue and limit the account. --ai true also scores each About me with WhatBox AI
//     (sends the texts even in a dry run; nothing is kept). On DateALittle (Dec 21 2026) it also reads messages
//     already sent for "I'm not a little person, but..." / "I'm 6'1"" (--messages false skips that), and reports
//     members with no height and the stature answers of those who stay. Try --dry-run first.
//     npm run import -w @whatbox/api -- niche-rules --site datealittle [--ai true] [--messages false] [--dry-run]
//   check-content  (Dec 2026): queues active members with a sexual username ("7in19YO") or sexual wording in About me
//     ("DTF"), and sends live photos WhatBox AI never checked (most came over from the old sites) through it now;
//     a phone number, handle or sexual text on a photo hides it for review. --recheck true re-checks every live photo.
//     npm run import -w @whatbox/api -- check-content --site afterh [--recheck true] [--dry-run]
//   contact-text  (Dec 2026): About me read with the hidden-contact checks (phone digits scattered through the text,
//     broken-up or spelled-out emails). Members caught only by these new checks go to the queue as "contact info in
//     profile"; nothing is changed or suspended. Reports counts and display names.
//     npm run import -w @whatbox/api -- contact-text --site hfriends [--dry-run]
//   profile-gaps  (Dec 2026): counts only. Members who'd be stopped on the "Quick update" screen at sign-in, by reason.
//     "outdated" counts members with a stored name or answer that is no longer accepted, by question.
//     npm run import -w @whatbox/api -- profile-gaps --site afterh
//   member-dates  (Dec 2026): imported members' join dates should be when they joined the OLD site, so they never
//     count or show as new sign-ups. Reports how the dates look (counts and years only); without --dry-run it gives
//     any that look new or are missing the earliest old-site date we have, and lines up the join-date column.
//     npm run import -w @whatbox/api -- member-dates --site afterh [--dry-run]
//   no-about  (Dec 2026): About me is required. New accounts (not imported) with an empty About me 2+ days after joining,
//     not seen in the last day, come off the site (soft delete; signing in brings them back and asks for one).
//     Housekeeping does this by itself for accounts from NO_ABOUT_RULE_FROM on; this is for older ones. Counts only.
//     --imported true also covers members imported from the old sites (Jeff, Dec 4).
//     npm run import -w @whatbox/api -- no-about --site afterh [--imported true] [--dry-run]
//   inactive-members  (Dec 2026): active members who haven't used the site for --months (default 24) come off it
//     (soft delete, reason 'inactive'; their waiting queue items close). Paid/VIP members are kept; on DateALittle so are
//     members who state dwarfism or short stature and are 5'6" or shorter, on HFriends members who select a specific disability (not 8+ boxes) (--remove-no-height true also removes those
//     who state it but gave no height). Suspended members are left alone. Try --dry-run first (counts only).
//     npm run import -w @whatbox/api -- inactive-members --site datealittle [--months 24] [--remove-no-height true] [--dry-run]
//   tall-members  (Dec 2026, DateALittle only): active members whose height shows as taller than 5'8" (Dec 21; was 5'10"+) are suspended
//     (hard rule 'too_tall', as for new sign-ups; earlier soft deletes for height become suspensions; queue items close). Report breaks them down for the edge cases.
//     --keep paid,verified,close,mentions,short-partner keeps those groups. Suspended members are left alone.
//     npm run import -w @whatbox/api -- tall-members --site datealittle [--keep paid,close] [--dry-run]
//   block-countries  (Dec 2026): adds named country lists (africa = all of Africa except South Africa, china) to the
//     site's high-risk list (new sign-ins from there are suspended), then suspends members already here who signed in
//     from there or whose profile says so. VPN users and possible travelers go to the queue instead.
//     npm run import -w @whatbox/api -- block-countries --site afterh --lists africa,china [--dry-run]
//   setup-groups  turns regional groups on for a site and creates the groups in scripts/groups/<site>.json
//     (skips any that already exist, so Owner Admin edits are kept). --emails lists a Platform Admin's email
//     (who the change is recorded as) and the organizer's member email(s); the first active member found
//     becomes organizer of each group that has none. Try --dry-run first.
//     --public on|off also shows or hides those groups on the public site (members still find them in the app).
//     npm run import -w @whatbox/api -- setup-groups --site afterh --emails a@x.com,b@y.com [--public off] [--dry-run]
//   Extracts look sign-in IPs up in DB-IP Lite (downloaded then; --no-ip-check skips it) and keep only
//   the derived countries in the bundle, never the IPs.
//
// In Azure (the "Import members" workflow), --bundle blob:<prefix> reads bundles from the private
// "imports" container, and --report-blob <name> writes the counts back there for the workflow summary.
//
// Output is counts only. Member details never go to the console or logs.
import { SiteCrypto, type Group, type Member } from '@whatbox/core';
import { BlobServiceClient, StorageSharedKeyCredential } from '@azure/storage-blob';
import { mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { config } from '../src/config';
import { closePools, createPlatform, keyProvider, pool } from '../src/db';
import { fingerprint } from '../src/photos';
import { WorldGeo } from '../src/geo';
import { PgControlRepo, PgSiteRepo, siteDbName } from '../src/pg-repo';
import { createPhotoStore } from '../src/photos';
import { readBundle } from '../src/import/bundle';
import { extractLegacy, LEGACY_SITES, type LegacySite } from '../src/import/legacy';
import { fillAnswers, loadBundles, removeImported, riskCheckImported } from '../src/import/load';
import { LocalIpIntel } from '../src/ipintel';
import { extractSkadate } from '../src/import/skadate';

function args(argv: string[]) {
  const out: Record<string, string[]> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2);
    const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
    (out[k] ??= []).push(v);
  }
  return out;
}
const one = (a: Record<string, string[]>, k: string, required = true) => {
  const v = a[k]?.[0];
  if (!v && required) throw new Error(`--${k} is required`);
  return v ?? '';
};

const IMPORTS_CONTAINER = 'imports';
function importsContainer() {
  if (!config.azureStorageAccount || !config.azureStorageKey) throw new Error('blob: bundles need AZURE_STORAGE_ACCOUNT and AZURE_STORAGE_KEY.');
  const cred = new StorageSharedKeyCredential(config.azureStorageAccount, config.azureStorageKey);
  return new BlobServiceClient(`https://${config.azureStorageAccount}.blob.core.windows.net`, cred).getContainerClient(IMPORTS_CONTAINER);
}

/** Copies blob:<prefix> bundles from the imports container into a private temporary folder. */
async function fetchBlobBundles(prefix: string, into: string) {
  const cont = importsContainer();
  const clean = prefix.replace(/^\/+|\/+$/g, '') + '/';
  let n = 0;
  for await (const b of cont.listBlobsFlat({ prefix: clean })) {
    const rel = b.name.slice(clean.length);
    if (!rel || rel.includes('..')) continue;
    const dest = join(into, rel);
    await mkdir(dirname(dest), { recursive: true, mode: 0o700 });
    await cont.getBlobClient(b.name).downloadToFile(dest);
    n++;
  }
  if (!n) throw new Error(`Nothing found under ${IMPORTS_CONTAINER}/${clean}`);
  return into;
}

/** A --bundle folder may hold one bundle, or several (one per sub-folder, loaded in name order). */
async function bundleDirs(dirs: string[]) {
  const out: string[] = [];
  for (const d of dirs) {
    const entries = await readdir(d, { withFileTypes: true });
    if (entries.some((e) => e.name === 'info.json')) out.push(d);
    else out.push(...entries.filter((e) => e.isDirectory()).map((e) => join(d, e.name)).sort());
  }
  return out;
}

/** The Azure job is started with no arguments of its own; it reads them from imports/jobs/next.json. */
async function argsFromBlob(): Promise<string[]> {
  const blob = importsContainer().getBlockBlobClient('jobs/next.json');
  const task = JSON.parse((await blob.downloadToBuffer()).toString('utf8')) as { args: string[] };
  await blob.delete(); // single use
  if (!Array.isArray(task.args) || !['load', 'remove', 'risk-check', 'fill-answers', 'apply-rules', 'setup-groups', 'score-photos', 'stature-photos', 'niche-rules', 'check-content', 'member-dates', 'recheck-flags', 'inactive-members', 'tall-members', 'block-countries', 'profile-gaps', 'contact-text', 'no-about', 'suspend-new'].includes(task.args[0])) throw new Error('jobs/next.json must hold {"args": ["load" | "remove" | "risk-check" | "fill-answers" | "apply-rules" | "setup-groups" | "score-photos" | "stature-photos" | "niche-rules" | "check-content" | "member-dates" | "recheck-flags" | "inactive-members" | "tall-members" | "block-countries" | "profile-gaps" | "contact-text" | "no-about", ...]}');
  return task.args.map(String);
}

/** Turns groups on and creates the site's starter groups. Reports names and counts only, never member details. */
async function setupGroups(site: NonNullable<Awaited<ReturnType<PgControlRepo['findSite']>>>, control: PgControlRepo, repo: PgSiteRepo, emails: string[], dryRun: boolean, publicPage?: boolean) {
  const spec = JSON.parse(await readFile(join(__dirname, 'groups', `${site.slug}.json`), 'utf8')) as { groups: Partial<Group>[] };
  const admin = (await control.listAdmins()).find((x) => x.role === 'platform' && emails.includes(x.email.toLowerCase()));
  if (!admin) throw new Error('None of --emails belongs to a Platform Admin.');
  const crypto = new SiteCrypto(keyProvider(), site.id);
  let organizer: string | undefined;
  for (const e of emails) {
    const m = await repo.findMemberByHash('email', await crypto.lookupHash(e));
    if (m && m.status === 'active') { organizer = m.id; break; }
  }
  const { platform } = createPlatform();
  const report: { site: string; dryRun: boolean; groupsWereOn: boolean; organizerFound: boolean; groups: Record<string, string> } = {
    site: site.slug, dryRun, groupsWereOn: !!site.settings.groups?.enabled, organizerFound: !!organizer, groups: {},
  };
  if (!report.groupsWereOn && !dryRun) {
    const cur = site.settings.groups;
    await platform.adminUpdateSite(admin, site.id, { settings: { groups: { enabled: true, freeChat: cur?.freeChat ?? false, paidShareContact: cur?.paidShareContact ?? true } } });
  }
  let rows = await platform.adminGroups(admin, site.id);
  for (const g of spec.groups) {
    let row = rows.find((r) => r.slug === g.slug);
    const notes: string[] = [];
    if (row) notes.push('already there, left as is');
    else if (dryRun) notes.push('would create');
    else { rows = await platform.adminSaveGroup(admin, site.id, { ...g, ...(publicPage !== undefined ? { publicPage } : {}) }); row = rows.find((r) => r.slug === g.slug); notes.push('created'); }
    if (row && publicPage !== undefined && row.publicPage !== publicPage) {
      if (dryRun) notes.push(publicPage ? 'would show publicly' : 'would hide from the public site');
      else {
        const { members: _m, pending: _p, moderators: _mods, ...group } = row;
        rows = await platform.adminSaveGroup(admin, site.id, { ...group, publicPage });
        row = rows.find((r) => r.slug === g.slug);
        notes.push(publicPage ? 'now public' : 'hidden from the public site');
      }
    }
    if (row) notes.push(row.publicPage ? 'public page on' : 'members only');
    if (row?.moderators.some((m) => m.role === 'owner')) notes.push('has an organizer');
    else if (!organizer) notes.push('no organizer (member email not found)');
    else if (dryRun || !row) notes.push('would set organizer');
    else { await platform.adminSetGroupRole(admin, site.id, row.id, organizer, 'owner'); notes.push('organizer set'); }
    report.groups[g.name ?? g.slug ?? '?'] = notes.join('; ');
  }
  return report;
}

(async () => {
  let argv = process.argv.slice(2);
  if (argv[0] === 'from-blob') argv = await argsFromBlob();
  const [cmd, ...rest] = argv;
  const a = args(rest);
  const dryRun = a['dry-run']?.[0] === 'true';
  const ipIntel = async () => {
    if (a['no-ip-check']) return undefined;
    const i = new LocalIpIntel({ tor: false, countryUrl: config.geoipCountryUrl || undefined, asnUrl: config.geoipAsnUrl || undefined });
    if (!(await i.loadNow())) console.warn('IP country database did not load: sign-in countries are left out of this bundle.');
    return i;
  };

  if (cmd === 'extract-legacy') {
    const site = one(a, 'site') as LegacySite;
    if (!LEGACY_SITES.includes(site)) throw new Error(`--site must be one of ${LEGACY_SITES.join(', ')}`);
    const conn = process.env.SOURCE_MSSQL;
    if (!conn) throw new Error('Set SOURCE_MSSQL to the restored database connection string.');
    const info = await extractLegacy(site, conn, one(a, 'out'), { photos: a.photos?.[0] !== 'false', ipIntel: await ipIntel() });
    console.log(JSON.stringify({ source: info.source, site: info.site, counts: info.counts, skipped: info.skipped }, null, 2));
    return;
  }
  if (cmd === 'extract-skadate') {
    const url = process.env.SOURCE_MYSQL;
    if (!url) throw new Error('Set SOURCE_MYSQL to mysql://user:pass@host:3306/database');
    const info = await extractSkadate(url, one(a, 'out'), { photosDir: one(a, 'photos', false) || undefined, ipIntel: await ipIntel() });
    console.log(JSON.stringify({ source: info.source, site: info.site, counts: info.counts, skipped: info.skipped }, null, 2));
    return;
  }

  const slug = one(a, 'site');
  const control = new PgControlRepo(pool(config.controlDb));
  const site = await control.findSite(slug);
  if (!site) throw new Error(`No site "${slug}" in the control database. Run migrations first.`);
  const repo = new PgSiteRepo(pool(siteDbName(site.slug)));
  const photos = createPhotoStore();

  let tmp: string | undefined;
  const output = async (result: unknown) => {
    const text = JSON.stringify(result, null, 2);
    console.log(text);
    const name = one(a, 'report-blob', false);
    if (name) await importsContainer().getBlockBlobClient(name).upload(text, Buffer.byteLength(text), { blobHTTPHeaders: { blobContentType: 'application/json' } });
  };
  try {
    if (cmd === 'load' || cmd === 'risk-check' || cmd === 'fill-answers') {
      const deadSignups = (one(a, 'dead-signups', false) || 'flag') as 'flag' | 'suspend' | 'remove';
      if (!['flag', 'suspend', 'remove'].includes(deadSignups)) throw new Error('--dead-signups must be flag, suspend or remove');
      const given: string[] = [];
      for (const b of a.bundle ?? []) {
        if (!b.startsWith('blob:')) { given.push(b); continue; }
        tmp ??= await mkdtemp(join(tmpdir(), 'wbx-import-'));
        given.push(await fetchBlobBundles(b.slice(5), join(tmp, String(given.length))));
      }
      const dirs = await bundleDirs(given);
      if (!dirs.length) throw new Error('Give at least one --bundle folder.');
      const bundles = [];
      for (const d of dirs) bundles.push(await readBundle(d));
      const crypto = new SiteCrypto(keyProvider(), site.id);
      if (cmd === 'fill-answers') await output(await fillAnswers(bundles, { site, repo, crypto, dryRun }));
      else if (cmd === 'risk-check') await output(await riskCheckImported(bundles, { site, repo, crypto, now: new Date(), dryRun }));
      else await output(await loadBundles(bundles, { site, repo, crypto, geo: new WorldGeo(), photos, now: new Date(), dryRun, deadSignups }));
    } else if (cmd === 'remove') {
      await output(await removeImported(repo, site, photos, dryRun));
    } else if (cmd === 'apply-rules') {
      const { platform } = createPlatform();
      const fetchPhoto = async (url: string) => {
        const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
        return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
      };
      await output(await platform.applyRulesToExisting(site, { dryRun, profileCountry: a['profile-country']?.[0] !== 'false', fetchPhoto }));
    } else if (cmd === 'setup-groups') {
      const pub = one(a, 'public', false);
      if (pub && pub !== 'on' && pub !== 'off' && pub !== 'keep') throw new Error('--public must be on, off or keep');
      await output(await setupGroups(site, control, repo, one(a, 'emails').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean), dryRun, pub === 'on' ? true : pub === 'off' ? false : undefined));
    } else if (cmd === 'score-photos') {
      const { platform } = createPlatform();
      const fetchPhoto = async (url: string) => {
        const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
        return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
      };
      await output(await platform.scorePhotosOnSite(site, { dryRun, fetchPhoto, fingerprintOf: (d) => fingerprint(Buffer.from(d)) }));
    } else if (cmd === 'stature-photos') {
      const { platform } = createPlatform();
      const fetchPhoto = async (url: string) => {
        const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
        return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
      };
      await output(await platform.statureCheckOnSite(site, { dryRun, fetchPhoto, recheck: a.recheck?.[0] === 'true' }));
    } else if (cmd === 'check-content') {
      const { platform } = createPlatform();
      const fetchPhoto = async (url: string) => {
        const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
        return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
      };
      await output(await platform.checkContentOnSite(site, { dryRun, fetchPhoto, recheck: a.recheck?.[0] === 'true' }));
    } else if (cmd === 'member-dates') {
      const { platform } = createPlatform();
      await output(await platform.fixImportedJoinDates(site, { dryRun }));
    } else if (cmd === 'no-about') {
      const { platform } = createPlatform();
      await output(await platform.removeNoAboutOnSite(site, { dryRun, includeImported: a.imported?.[0] === 'true' }));
    } else if (cmd === 'inactive-members') {
      const { platform } = createPlatform();
      const months = Number(a.months?.[0] ?? 24);
      if (!Number.isInteger(months) || months < 1) throw new Error('--months must be a whole number, 1 or more');
      await output(await platform.removeInactiveMembers(site, { dryRun, months, removeNoHeight: a['remove-no-height']?.[0] === 'true' }));
    } else if (cmd === 'tall-members') {
      const { platform } = createPlatform();
      const keep = new Set((a.keep?.[0] ?? '').split(',').map((x) => x.trim()).filter(Boolean));
      const bad = [...keep].filter((k) => !['paid', 'verified', 'close', 'mentions', 'short-partner'].includes(k));
      if (bad.length) throw new Error(`--keep takes paid, verified, close, mentions, short-partner (not ${bad.join(', ')})`);
      await output(await platform.removeTallMembers(site, { dryRun, keepPaid: keep.has('paid'), keepVerified: keep.has('verified'), keepClose: keep.has('close'), keepMentions: keep.has('mentions'), keepShortPartner: keep.has('short-partner') }));
    } else if (cmd === 'suspend-new') {
      // Jeff, Dec 21 2026: suspend accounts that joined in the last --hours whose display name starts with --name.
      const prefix = one(a, 'name').trim().toLowerCase();
      const hours = Number(a.hours?.[0] ?? 2);
      if (prefix.length < 2) throw new Error('--name needs at least 2 letters');
      if (!(hours > 0 && hours <= 48)) throw new Error('--hours must be between 1 and 48');
      const since = new Date(Date.now() - hours * 3_600_000).toISOString();
      const hits: Member[] = [];
      for (let offset = 0; ; offset += 500) {
        const { rows } = await repo.listAllMembers(500, offset, undefined, 'active');
        if (!rows.length) break;
        hits.push(...rows.filter((m) => !m.imported && m.createdAt >= since && (m.displayName ?? '').trim().toLowerCase().startsWith(prefix)));
      }
      const at = new Date().toISOString();
      if (!dryRun) {
        for (const m of hits) {
          await repo.saveMember({ ...m, status: 'suspended', suspension: { at, by: 'Platform Admin (Jeff)', reason: 'other', text: `Suspended by request: new account named "${m.displayName}".` } });
          await repo.deleteSessionsOf(m.id);
          await control.audit({ id: `aud_${m.id}_${Date.now()}`, at, actorId: 'system', actorEmail: 'suspend-new task', siteId: site.id, action: 'member.status', target: m.id, detail: `suspended, new account named ${m.displayName}` }).catch(() => {});
        }
      }
      await output({ site: site.slug, dryRun, name: prefix, since, suspended: hits.map((m) => ({ id: m.id, displayName: m.displayName, createdAt: m.createdAt })) });
    } else if (cmd === 'block-countries') {
      const { platform } = createPlatform();
      await output(await platform.blockCountries(site, { dryRun, presets: (a.lists?.[0] ?? '').split(',').map((x) => x.trim()).filter(Boolean) }));
    } else if (cmd === 'contact-text') {
      const { platform } = createPlatform();
      await output(await platform.checkContactTextOnSite(site, { dryRun }));
    } else if (cmd === 'profile-gaps') {
      const { platform } = createPlatform();
      await output(await platform.profileGapsReport(site));
    } else if (cmd === 'niche-rules') {
      const { platform } = createPlatform();
      const signups = await platform.signupReport(site, 30);
      const rules = await platform.applyNicheRules(site, { dryRun, ai: a.ai?.[0] === 'true', messages: a.messages?.[0] !== 'false' });
      await output({ signups, rules });
    } else if (cmd === 'recheck-flags') {
      const { platform } = createPlatform();
      await output(await platform.recheckRiskFlags(site, { dryRun }));
    } else {
      throw new Error('Usage: import extract-legacy | extract-skadate | load | remove | risk-check | fill-answers | apply-rules | setup-groups | score-photos | stature-photos | recheck-flags | niche-rules | check-content | member-dates | inactive-members | tall-members | block-countries | profile-gaps | contact-text | no-about (see the top of scripts/import.ts)');
    }
  } finally {
    if (tmp) await rm(tmp, { recursive: true, force: true }); // the downloaded bundle holds member data
  }
})()
  .then(() => closePools())
  .catch(async (e) => { console.error(e instanceof Error ? e.message : e); await closePools().catch(() => {}); process.exit(1); });
