// Creates the control database and one database per site, then applies the schemas.
// Safe to re-run. Covers the seed sites plus any site a platform admin has added.
// Also brings each site's public look up to date and adds starter public pages (landing copy, footer
// pages, guides) that a site doesn't have yet. It never overwrites a page an admin edited or brings back one an
// admin deleted. The only member change is a one-time pass per site that moves kids answers to the Dec 2026 list
// ("Have kids" becomes "Have kids full-time", unanswered becomes "None").
import { accountOfSite, addPolicyNotices, upgradeMemberAnswers, upgradeKidsPlansAnswers, DEFAULT_REACH_STYLE, addStarterPages, seedSites, WHATBOX_ACCOUNT_ID, WHATBOX_MAILING_ADDRESS, type AdminUser, upgradeSiteFields, upgradeSiteTheme, type Site } from '@whatbox/core';
import { Client } from 'pg';
import { config, dbUrl } from '../src/config';
import { closePools, pool } from '../src/db-pool';
import { PgSiteRepo, siteDbName } from '../src/pg-repo';
import { applySql, ensureDb } from '../src/provision';
import { seedBrand } from '../src/brand-seed';
import { createPhotoStore } from '../src/photos';

(async () => {
  await ensureDb(config.controlDb);
  await applySql(config.controlDb, 'control.sql');
  const c = new Client({ connectionString: dbUrl(config.controlDb), ssl: config.pgSsl ? { rejectUnauthorized: true } : undefined });
  await c.connect();
  const sites = ((await c.query('SELECT doc FROM sites')).rows as { doc: Site }[]).map((r) => r.doc);
  const slugs = [...new Set([...seedSites(new Date()).map((s) => s.slug), ...sites.map((s) => s.slug)])];
  for (const slug of slugs) {
    const db = siteDbName(slug);
    await ensureDb(db);
    await applySql(db, 'site.sql');
  }
  const photos = createPhotoStore();
  for (const doc of sites) {
    const before = JSON.stringify(doc);
    // Bring older field definitions and looks up to date (e.g. AfterH status became multi-select).
    if (upgradeSiteFields(doc)) console.log(`upgraded fields for ${doc.slug}`);
    if (upgradeSiteTheme(doc)) console.log(`updated look for ${doc.slug}`);
    // Kids answers (Dec 2026): once per site, after the new kids list is in place.
    const kids = await upgradeMemberAnswers(doc, new PgSiteRepo(pool(siteDbName(doc.slug))));
    if (kids) console.log(`${doc.slug}: moved ${kids} kids answers to the new list`);
    // Plans for kids wording (Dec 16 2026): two "don't want" choices became one, once per site.
    const plans = await upgradeKidsPlansAnswers(doc, new PgSiteRepo(pool(siteDbName(doc.slug))));
    if (plans) console.log(`${doc.slug}: moved ${plans} Plans for kids answers to "Don't want more, but yours are OK"`);
    // Owner accounts: WhatBox's own (free) sites go into the built-in WhatBox account.
    if (!doc.accountId && accountOfSite(doc) === WHATBOX_ACCOUNT_ID) { doc.accountId = WHATBOX_ACCOUNT_ID; console.log(`${doc.slug}: put in the WhatBox owner account`); }
    // WhatBox's own sites print WhatBox LLC's address in announcement emails unless an admin set another.
    if (doc.licensing?.owned && !doc.settings.mailingAddress) { doc.settings.mailingAddress = WHATBOX_MAILING_ADDRESS; console.log(`${doc.slug}: set email postal address`); }
    // Reach-out style (Dec 2026): Jeff turned it on for the three launch sites. Once set, admins' on/off sticks.
    if (['afterh', 'hfriends', 'datealittle'].includes(doc.slug) && !doc.settings.reachStyle) { doc.settings.reachStyle = { ...DEFAULT_REACH_STYLE, enabled: true }; console.log(`${doc.slug}: reach-out style on`); }
    // Meta Pixel IDs (Jeff, Dec 12 2026): one per launch site. Filled in once; admins' later changes stick.
    const pixel = ({ afterh: '1593550475271744', hfriends: '1174423988317467', datealittle: '2304545426783383' } as Record<string, string>)[doc.slug];
    if (pixel && !doc.settings.metaPixel) { doc.settings.metaPixel = { enabled: true, pixelId: pixel }; console.log(`${doc.slug}: Meta Pixel on`); }
    // Reddit Pixel (Jeff, Dec 16 2026): AfterH. Filled in once; admins' later changes stick.
    const reddit = ({ afterh: 'a2_k75lxze0ek8a' } as Record<string, string>)[doc.slug];
    if (reddit && !doc.settings.redditPixel) { doc.settings.redditPixel = { enabled: true, pixelId: reddit }; console.log(`${doc.slug}: Reddit Pixel on`); }
    // Reddit sign-ups from the server (Jeff, Dec 17 2026), like Meta's. Set once; sends nothing until the token is in Key Vault.
    if (reddit && doc.settings.redditPixel && doc.settings.redditPixel.serverSignups === undefined) { doc.settings.redditPixel.serverSignups = true; console.log(`${doc.slug}: Reddit sign-ups from the server on`); }
    // Cookie popup back (Jeff, Dec 14 2026): on Dec 13 a migration hid it on WhatBox's sites ("load without asking").
    // Those sites ask again, unless an admin has picked a setting in Owner Admin since (cookieNoticeSetAt).
    if (doc.licensing?.owned && doc.settings.cookieNotice === 'auto' && !doc.settings.cookieNoticeSetAt) {
      doc.settings.cookieNotice = 'ask'; doc.settings.cookieNoticeSetAt = new Date().toISOString();
      console.log(`${doc.slug}: cookie popup shown again`);
    }
    // Health-related sites (Jeff, Dec 14 2026): sign-ups counted from the server with nothing that identifies anyone.
    // Set once; an admin's later on/off sticks. Sends nothing until the site's access token is in Key Vault.
    if (['afterh', 'hfriends', 'datealittle'].includes(doc.slug) && doc.settings.metaPixel && doc.settings.metaPixel.serverSignups === undefined) {
      doc.settings.metaPixel.serverSignups = true; console.log(`${doc.slug}: Meta sign-ups from the server on`);
    }
    // Logo and icons the owner gave us (brand-seed/<slug>/), once, only while the site has never had any.
    const brand = await seedBrand(doc, photos);
    if (brand.length) console.log(`${doc.slug}: added ${brand.join(', ')}`);
    const wrote = await addStarterPages(doc, new PgSiteRepo(pool(siteDbName(doc.slug))), new Date());
    if (wrote.length) console.log(`${doc.slug}: added pages ${wrote.join(', ')}`);
    const notices = await addPolicyNotices(doc, new PgSiteRepo(pool(siteDbName(doc.slug))), new Date());
    if (notices.length) console.log(`${doc.slug}: added the message-review paragraph to ${notices.join(', ')}`);
    if (JSON.stringify(doc) !== before) await c.query('UPDATE sites SET doc=$2, updated_at=now() WHERE id=$1', [doc.id, doc]);
  }
  // Older owner logins have no account yet: they join the account of the sites they manage. Sites
  // from another account are taken off their list, so a login only ever reaches one account's sites.
  const admins = ((await c.query('SELECT doc FROM admins')).rows as { doc: AdminUser }[]).map((r) => r.doc);
  for (const a of admins) {
    if (a.role !== 'owner' || a.accountId) continue;
    const acct = sites.filter((x) => a.siteIds.includes(x.id)).map((x) => accountOfSite(x)).find(Boolean);
    if (!acct) { console.log(`owner ${a.id}: no account yet (no sites), add one in Platform Admin`); continue; }
    a.accountId = acct;
    a.siteIds = a.siteIds.filter((sid) => { const x = sites.find((y) => y.id === sid); return !!x && accountOfSite(x) === acct; });
    await c.query('UPDATE admins SET doc=$2 WHERE id=$1', [a.id, a]);
    console.log(`owner ${a.id}: put in account ${acct}`);
  }
  await c.end();
  await closePools();
})().catch((e) => { console.error(e); process.exit(1); });
