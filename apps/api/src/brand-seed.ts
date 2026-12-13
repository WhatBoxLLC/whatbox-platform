// Starting logo and icons for WhatBox's own sites, from files the owner sent (brand-seed/<slug>/logo.png,
// icon.png, favicon.png: already trimmed, transparent PNGs). Run by migrate on every deploy, but only
// fills a site that has never had a logo or icon: once theme.brand exists (even after an owner removes
// everything), uploads in Owner Admin are the only thing that change it.
import type { PhotoStore, Site, SiteBrand } from '@whatbox/core';
import { randomId } from '@whatbox/core';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const DIR = join(__dirname, '..', 'brand-seed');

export async function seedBrand(site: Site, photos: PhotoStore | undefined, dir = DIR): Promise<string[]> {
  if (site.theme.brand || !photos) return [];
  const folder = join(dir, site.slug);
  if (!existsSync(folder)) return [];
  const brand: SiteBrand = { v: 1 };
  const added: string[] = [];
  for (const kind of ['logo', 'icon', 'favicon'] as const) {
    const file = join(folder, `${kind}.png`);
    if (!existsSync(file)) continue;
    const data = await readFile(file);
    const key = `brand/${kind}-${randomId('')}`;
    await photos.put(site, key, data, 'image/png');
    if (kind === 'logo') {
      const m = await sharp(data).metadata();
      brand.logoKey = key;
      if (m.width && m.height) brand.logoAspect = Math.round((m.width / m.height) * 1000) / 1000;
    } else if (kind === 'icon') brand.iconKey = key;
    else brand.faviconKey = key;
    added.push(kind);
  }
  if (added.length) site.theme = { ...site.theme, brand };
  return added;
}
