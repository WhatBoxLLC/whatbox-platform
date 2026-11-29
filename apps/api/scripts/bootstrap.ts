// First-time setup for a real (prod) environment. Safe to re-run and never deletes anything:
// - adds BOOTSTRAP_ADMIN_EMAIL as a Platform Admin (owner of the WhatBox sites) if not there yet
// - creates AfterH, HFriends and DateALittle with their default settings, real domains only and
//   no members, unless a site with that id already exists (an existing site is left untouched)
// Runs as the `bootstrap` job, started by the deploy workflow when an admin email is given.
import { seedSites, type Site } from '@whatbox/core';
import { closePools, pool } from '../src/db';
import { config } from '../src/config';
import { PgControlRepo } from '../src/pg-repo';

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
    console.log(`${site.slug}: created (${site.domains.join(', ')})`);
  }
  await closePools();
})().catch((e) => { console.error(e); process.exit(1); });
