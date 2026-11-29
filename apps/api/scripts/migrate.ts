// Creates the control database and one database per site, then applies the schemas.
// Safe to re-run. Covers the seed sites plus any site a platform admin has added.
// Also brings each site's public look up to date and adds starter public pages (landing copy, footer
// pages, guides) that a site doesn't have yet. It never touches members, and never overwrites a page an
// admin edited or brings back one an admin deleted.
import { addPolicyNotices, addStarterPages, seedSites, WHATBOX_MAILING_ADDRESS, upgradeSiteFields, upgradeSiteTheme, type Site } from '@whatbox/core';
import { Client } from 'pg';
import { config, dbUrl } from '../src/config';
import { closePools, pool } from '../src/db-pool';
import { PgSiteRepo, siteDbName } from '../src/pg-repo';
import { applySql, ensureDb } from '../src/provision';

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
  for (const doc of sites) {
    const before = JSON.stringify(doc);
    // Bring older field definitions and looks up to date (e.g. AfterH status became multi-select).
    if (upgradeSiteFields(doc)) console.log(`upgraded fields for ${doc.slug}`);
    if (upgradeSiteTheme(doc)) console.log(`updated look for ${doc.slug}`);
    // WhatBox's own sites print WhatBox LLC's address in announcement emails unless an admin set another.
    if (doc.licensing?.owned && !doc.settings.mailingAddress) { doc.settings.mailingAddress = WHATBOX_MAILING_ADDRESS; console.log(`${doc.slug}: set email postal address`); }
    const wrote = await addStarterPages(doc, new PgSiteRepo(pool(siteDbName(doc.slug))), new Date());
    if (wrote.length) console.log(`${doc.slug}: added pages ${wrote.join(', ')}`);
    const notices = await addPolicyNotices(doc, new PgSiteRepo(pool(siteDbName(doc.slug))), new Date());
    if (notices.length) console.log(`${doc.slug}: added the message-review paragraph to ${notices.join(', ')}`);
    if (JSON.stringify(doc) !== before) await c.query('UPDATE sites SET doc=$2, updated_at=now() WHERE id=$1', [doc.id, doc]);
  }
  await c.end();
  await closePools();
})().catch((e) => { console.error(e); process.exit(1); });
