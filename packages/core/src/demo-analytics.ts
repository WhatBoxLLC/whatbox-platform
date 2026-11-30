// Placeholder dashboard history for the demo sites (preview, tests, dev seed). Never run on real sites.
import { addDays, reportDay } from './analytics';
import type { SiteRepo } from './repo';
import type { Site } from './types';
import { riskConfidence, riskFlags, riskReasons } from './network-risk';

function rng(seed: number) {
  let x = seed || 1;
  return () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
}

const PAGES = ['/', '/', '/', '/', '/guides', '/about', '/safety', '/privacy', '/first-date-ideas', '/how-it-works'];
const REFS = ['https://www.google.com/', 'https://www.google.com/', 'https://www.google.com/', '', '', 'https://www.bing.com/', 'https://duckduckgo.com/', 'https://www.reddit.com/r/dating', 'https://www.facebook.com/'];

export async function seedDemoAnalytics(repo: SiteRepo, site: Site, now: Date, memberIds: string[], days = 75) {
  const r = rng(site.id.length * 131 + site.slug.charCodeAt(1));
  const today = reportDay(now);
  const scale = site.settings.mode === 'sensitive' ? 0.6 : 1;
  for (let i = days - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const weekday = new Date(day + 'T12:00:00Z').getUTCDay();
    const trend = 1 + (days - i) / days; // slowly growing
    const visitors = Math.round((18 + r() * 14) * trend * scale * (weekday === 0 || weekday === 6 ? 1.3 : 1));
    for (let v = 0; v < visitors; v++) {
      const visitor = `demo-${day}-${v}`;
      const pages = 1 + Math.floor(r() * 3);
      let at = Date.parse(day + 'T00:00:00Z') + Math.floor(r() * 20 * 3600_000);
      for (let p = 0; p < pages; p++) {
        await repo.recordHit({ day, at: new Date(at).toISOString(), path: PAGES[Math.floor(r() * PAGES.length)], refHost: p ? '' : refHost(REFS[Math.floor(r() * REFS.length)]), visitor });
        at += 60_000 + Math.floor(r() * 120_000);
      }
    }
    const active = memberIds.filter(() => r() < 0.25 * scale * trend);
    for (const id of active) await repo.markActive(id, day);
    const signedIn = active.filter(() => r() < 0.55);
    for (const id of signedIn) await repo.noteSignIn(id, day);
    await repo.bumpDaily('sign_ins', day, signedIn.length);
  }
}

function refHost(u: string) {
  if (!u) return '';
  const h = new URL(u).hostname.replace(/^www\./, '');
  return h.startsWith('google.') ? 'google' : h === 'bing.com' ? 'bing' : h === 'duckduckgo.com' ? 'duckduckgo' : h;
}

/** Preview only: one demo member who signs in from abroad, so the "Possible scammer" review can be seen. */
export async function seedDemoRisk(repo: SiteRepo, now: Date, memberId: string | undefined) {
  const m = memberId ? await repo.getMember(memberId) : null;
  if (!m || !m.country) return;
  const at = new Date(now.getTime() - 2 * 3600e3).toISOString();
  m.network = { countries: [{ code: m.country === 'NG' ? 'GH' : 'NG', count: 4, lastAt: at }], hosting: { org: 'M247 Europe SRL', lastAt: at } };
  m.about = `Am a God fearing and honest man, new to this. ${m.about}`.trim();
  const all = riskFlags(m), flags = all.filter((f) => f.review);
  const id = 'mod_demo_risk';
  m.risk = { openItemId: id };
  await repo.saveMember(m);
  await repo.saveModeration({ id, kind: 'risk', refId: m.id, memberId: m.id, summary: flags.map((f) => f.text).join(' '), reasons: riskReasons(all), confidence: riskConfidence(all) ?? 'low', status: 'pending', createdAt: at });
}
