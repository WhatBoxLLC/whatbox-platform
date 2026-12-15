import assert from 'node:assert/strict';
import { test } from 'node:test';
import { communityHub, HOOKUP_WORDS, LIVE_GROUPS } from '../src/articles/community-local';
import { hfriendsLocalPages } from '../src/articles/hfriends-local';
import { US_METROS } from '../src/articles/us-places';
import { faqPairs, parseBody, parseInline } from '../src/content';
import { addStarterPages, seedSites, starterPages, upgradeSiteFields, type ContentPage } from '../src/index';

const now = new Date('2026-12-15T00:00:00Z');
const site = (slug: string) => structuredClone(seedSites(now).find((s) => s.slug === slug)!);
function memRepo(initial: ContentPage[] = []) {
  const pages = new Map(initial.map((p) => [p.slug, p]));
  return { pages, async listPages() { return [...pages.values()]; }, async savePage(p: ContentPage) { pages.set(p.slug, p); } };
}
const COMMUNITY = { afterh: 'herpes-support-groups-', hfriends: 'disability-social-groups-', datealittle: 'little-people-meetups-' } as const;
const DATING = { afterh: 'herpes-dating-', hfriends: 'disability-dating-', datealittle: 'little-people-dating-' } as const;
/** The text of one "## heading" section. */
const section = (body: string, heading: string) => {
  const at = body.indexOf(`## ${heading}`);
  if (at < 0) return '';
  const next = body.indexOf('\n## ', at + 3);
  return body.slice(at, next < 0 ? undefined : next);
};

for (const slug of ['afterh', 'hfriends', 'datealittle'] as const) {
  test(`${slug} community pages: 25 cities and a hub, unique, linked, never hook-up wording`, () => {
    const pages = starterPages(site(slug), now);
    const slugs = new Set(pages.map((p) => p.slug));
    assert.equal(slugs.size, pages.length, 'no duplicate slugs');
    const city = pages.filter((p) => p.slug.startsWith(COMMUNITY[slug]) && p.slug !== communityHub(slug));
    const hub = pages.find((p) => p.slug === communityHub(slug))!;
    assert.equal(city.length, 25);
    assert.equal(hub.placement, 'landing');
    for (const mt of US_METROS) assert.ok(slugs.has(COMMUNITY[slug] + mt.slug), mt.name);
    const all = [...city, hub];
    assert.equal(new Set(all.map((p) => p.seoTitle)).size, all.length, 'unique titles');
    assert.equal(new Set(all.map((p) => p.seoDescription)).size, all.length, 'unique descriptions');
    assert.equal(new Set(all.map((p) => p.body)).size, all.length, 'unique bodies');
    for (const p of all) {
      assert.ok(p.seoTitle!.length <= 70, `${p.slug} title ${p.seoTitle}`);
      assert.ok(p.seoDescription!.length <= 170, `${p.slug} description ${p.seoDescription!.length}`);
      assert.doesNotMatch(`${p.title} ${p.summary} ${p.body}`, HOOKUP_WORDS, p.slug);
      assert.match(p.body, /Hide my profile from Dating/, p.slug);
      assert.ok(faqPairs(p).length >= 3, p.slug);
      if (slug === 'afterh') assert.match(p.body, /no cure/i, p.slug);
      for (const r of p.related ?? []) assert.ok(slugs.has(r), `${p.slug} related ${r}`);
      for (const b of parseBody(p.body)) {
        const texts = b.type === 'list' ? b.items : b.type === 'titled' ? [b.title, b.text] : [b.text];
        for (const t of texts) for (const r of parseInline(t)) {
          if (r.type !== 'link') continue;
          if (r.href.startsWith('/groups/')) assert.ok(Object.values(LIVE_GROUPS[slug]).some((g) => r.href === `/groups/${g.slug}`), r.href);
          else if (r.href.startsWith('/')) assert.ok(slugs.has(r.href.slice(1)), `${p.slug} -> ${r.href}`);
          else assert.match(r.href, /^https:\/\//);
        }
      }
    }
    // Every dating city/state page and the dating hub point to the community side, in one short section.
    const dating = pages.filter((p) => p.placement === 'local' && p.slug.startsWith(DATING[slug]));
    assert.equal(dating.length, 75);
    for (const p of [...dating, pages.find((x) => x.slug === `${DATING[slug]}near-me`)!]) {
      const s = section(p.body, 'Not dating right now? Come for the community');
      assert.ok(s, p.slug);
      assert.doesNotMatch(s, HOOKUP_WORDS, p.slug);
      assert.ok(p.body.indexOf('## Not dating right now') < p.body.indexOf('## Common questions'), `${p.slug} keeps FAQ last`);
    }
    // Home and FAQ: a "More than dating" section and a "just to make friends" answer, no relationship-status words.
    const home = pages.find((p) => p.slug === 'home')!;
    assert.doesNotMatch(section(home.body, 'More than dating'), HOOKUP_WORDS);
    assert.ok(section(home.body, 'More than dating'));
    assert.doesNotMatch(home.body, /partnered or married/);
    const faq = pages.find((p) => p.slug === 'faq')!;
    assert.equal(faqPairs(faq).filter((q) => /just to make friends/.test(q.q)).length, 1);
  });
}

test('AfterH Dallas: DFW Friends is featured on both sides; a city without a group invites an organizer', () => {
  const pages = starterPages(site('afterh'), now);
  const dallas = pages.find((p) => p.slug === 'herpes-support-groups-dallas')!;
  assert.match(dallas.body, /\[DFW Friends\]\(\/groups\/dfw-friends\)/);
  assert.match(dallas.body, /\(\/herpes-dating-dallas\)/);
  assert.match(pages.find((p) => p.slug === 'herpes-dating-dallas')!.body, /DFW Friends meets around/);
  assert.match(pages.find((p) => p.slug === 'herpes-dating-texas')!.body, /DFW Friends, Houston Friends, San Antonio Friends and Austin Friends meet in person/);
  assert.match(pages.find((p) => p.slug === 'herpes-support-groups-seattle')!.body, /organize/);
  assert.doesNotMatch(pages.find((p) => p.slug === 'disability-social-groups-dallas')?.body ?? '', /./);
});

test('an unedited live dating page picks up the community section on deploy; an edited one is kept', async () => {
  const s = site('hfriends');
  const raw = hfriendsLocalPages(s).map((d) => ({ ...d, published: true, updatedAt: 'x' }) as ContentPage);
  const tx = raw.find((p) => p.slug === 'disability-dating-texas')!;
  const ca = raw.find((p) => p.slug === 'disability-dating-california')!;
  const repo = memRepo([tx, { ...ca, body: `${ca.body}\n\nEdited.` }]);
  s.starterPages = [tx.slug, ca.slug];
  const wrote = await addStarterPages(s, repo, now);
  assert.ok(wrote.includes(tx.slug) && !wrote.includes(ca.slug));
  assert.match(repo.pages.get(tx.slug)!.body, /Not dating right now\?/);
  assert.doesNotMatch(repo.pages.get(ca.slug)!.body, /Not dating right now\?/);
  assert.ok(wrote.includes('disability-social-groups-dallas'));
  assert.deepEqual(await addStarterPages(s, repo, now), [], 'second deploy changes nothing');
});

test('stored HFriends and DateALittle turn groups and the hide switches on once; an admin turning them off sticks', () => {
  for (const slug of ['hfriends', 'datealittle']) {
    const s = site(slug);
    delete s.settings.groups;
    delete s.settings.hideOptions;
    s.upgrades = [];
    upgradeSiteFields(s);
    assert.deepEqual(s.settings.groups, { enabled: true, freeChat: false, paidShareContact: true });
    assert.equal(s.settings.hideOptions, true);
    s.settings.groups = { enabled: false, freeChat: false, paidShareContact: true };
    s.settings.hideOptions = false;
    assert.equal(upgradeSiteFields(s), false);
    assert.equal(s.settings.groups?.enabled, false);
    assert.equal(s.settings.hideOptions, false);
  }
  const p2 = site('player2dating');
  upgradeSiteFields(p2);
  assert.ok(!p2.settings.groups?.enabled);
});
