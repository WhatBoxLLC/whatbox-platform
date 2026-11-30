// First-time setup for a real (prod) environment. Safe to re-run and never deletes anything:
// - adds BOOTSTRAP_ADMIN_EMAIL as a Platform Admin (owner of the WhatBox sites) if not there yet
// - creates AfterH, HFriends, DateALittle, SwingAndScore and Player2Dating with their default settings, real domains only,
//   no members and their starter pages, unless a site with that id already exists (an existing site is left untouched)
// The site's database already exists: the migrate job runs first and creates one for every built-in site.
// Runs as the `bootstrap` job, started by the deploy workflow when an admin email is given.
import { addStarterPages, seedSites, type Site } from '@whatbox/core';
import { closePools, pool } from '../src/db';
import { config } from '../src/config';
import { PgControlRepo, PgSiteRepo, siteDbName } from '../src/pg-repo';

(async () => {
  const email = (process.env.BOOTSTRAP_ADMIN_EMAIL ?? '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Set BOOTSTRAP_ADMIN_EMAIL to the first Platform Admin email.');
  const control = new PgControlRepo(pool(config.controlDb));
  const now = new Date();

  const existing = await control.getAdminByEmail(email);
  // The first admin is adm_platform_1. A later email (a second login for the same person, or
  // another WhatBox admin) gets the next free id, so it never replaces an existing admin.
  let adminId = existing?.id ?? 'adm_platform_1';
  for (let n = 2; !existing && (await control.getAdmin(adminId)); n++) adminId = `adm_platform_${n}`;
  if (!existing) {
    await control.saveAdmin({ id: adminId, email, name: 'Platform Admin', role: 'platform', siteIds: [] });
    console.log('platform admin added');
  } else console.log('platform admin already there');

  for (const tpl of seedSites(now)) {
    if (await control.getSite(tpl.id)) { console.log(`${tpl.slug}: already there, left as is`); continue; }
    const site: Site = {
      ...tpl,
      domains: tpl.domains.filter((d) => !d.endsWith('.localhost')),
      ownerIds: [adminId],
      createdAt: now.toISOString(),
    };
    await control.saveSite(site);
    const pages = await addStarterPages(site, new PgSiteRepo(pool(siteDbName(site.slug))), now);
    await control.saveSite(site); // remembers which starter pages were added
    console.log(`${site.slug}: created (${site.domains.join(', ')}), ${pages.length} pages`);
  }
  await closePools();
})().catch((e) => { console.error(e); process.exit(1); });
