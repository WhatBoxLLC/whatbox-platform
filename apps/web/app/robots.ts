import type { MetadataRoute } from 'next';
import { baseUrl } from '../lib/site';

export const dynamic = 'force-dynamic';

// Only the public pages on a site's real domain are crawlable. The member app lives on its own origin and sends noindex.
export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = await baseUrl();
  // Default Azure addresses (dev, and prod's own app address) would duplicate the real domains' content.
  if (/\.azurecontainerapps\.io$|\/\/localhost|\/\/127\./.test(base.replace(/:\d+$/, ''))) return { rules: [{ userAgent: '*', disallow: '/' }] };
  return { rules: [{ userAgent: '*', allow: '/' }], sitemap: `${base}/sitemap.xml` };
}
