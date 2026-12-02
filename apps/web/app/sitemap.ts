import type { MetadataRoute } from 'next';
import { articleCategories, HOME_SLUG } from '@whatbox/core';
import { baseUrl, getGroups, getPages, getSite } from '../lib/site';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = await baseUrl();
  const [pages, site, groups] = await Promise.all([getPages(), getSite(), getGroups()]);
  const newest = (list: { updatedAt: string }[]) => list.map((p) => p.updatedAt).sort().at(-1);
  return [
    { url: base + '/', changeFrequency: 'weekly', priority: 1 },
    { url: base + '/guides', lastModified: newest(pages.filter((p) => p.placement === 'guides')), changeFrequency: 'weekly', priority: 0.8 },
    ...articleCategories(pages).map((c) => ({ url: `${base}/guides/${c.slug}`, lastModified: newest(c.articles), changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...(site.groups && groups.length ? [
      { url: base + '/groups', lastModified: newest(groups), changeFrequency: 'weekly' as const, priority: 0.6 },
      ...groups.map((g) => ({ url: `${base}/groups/${g.slug}`, lastModified: g.updatedAt, priority: 0.6 })),
    ] : []),
    ...pages.filter((p) => p.slug !== HOME_SLUG && p.placement !== 'none' && !p.noindex).map((p) => ({ url: `${base}/${p.slug}`, lastModified: p.updatedAt, priority: p.kind === 'article' || p.placement === 'landing' ? 0.7 : p.placement === 'local' ? 0.6 : 0.3 })),
  ];
}
