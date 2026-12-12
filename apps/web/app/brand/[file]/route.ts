// The site's logo and icons, from the API (apps/api/src/brand.ts). Same-origin, so browsers find
// /favicon.ico and /brand/apple-touch-icon.png where they expect them, and emails can link here.
import { BRAND_FILES } from '@whatbox/core';
import { brandResponse } from '../../../lib/brand';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!BRAND_FILES.includes(file)) return new Response('Not found', { status: 404 });
  return brandResponse(file);
}
