import type { MetadataRoute } from 'next';
import { getSite } from '../lib/site';

export const dynamic = 'force-dynamic';

// "Add to Home Screen" on Android and desktop Chrome: the site's name, colors and icons.
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const site = await getSite();
  const v = site.brand?.v ?? 0;
  const bg = site.brand?.iconBackground ?? '#FFFFFF';
  return {
    name: site.name,
    short_name: site.name,
    start_url: '/',
    display: 'browser',
    background_color: site.theme.ground,
    theme_color: bg,
    icons: [
      { src: `/brand/icon-192.png?v=${v}`, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: `/brand/icon-512.png?v=${v}`, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: `/brand/icon-maskable-512.png?v=${v}`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
