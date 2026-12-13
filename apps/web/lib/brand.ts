// Fetches one brand file (logo or icon) for this request's site from the API.
import { siteKey } from './site';

const API = process.env.API_URL ?? 'http://localhost:4000';

export async function brandResponse(file: string): Promise<Response> {
  const key = await siteKey();
  const res = await fetch(`${API}/v1/brand/${encodeURIComponent(key)}/${encodeURIComponent(file)}`, { next: { revalidate: 300 } }).catch(() => null);
  if (!res || !res.ok) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'public, max-age=300' } });
  return new Response(await res.arrayBuffer(), {
    headers: {
      'Content-Type': res.headers.get('content-type') ?? 'image/png',
      // Pages link with ?v=<version>, which changes on every upload; a plain /favicon.ico refreshes daily.
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
