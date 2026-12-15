import assert from 'node:assert/strict';
import { test } from 'node:test';
import { afterhHomeAndFaqV1 } from '../src/articles/afterh-landing';
import { addStarterPages, HOME_SLUG, seedSites, starterPages, upgradeSiteTheme, type ContentPage } from '../src/index';

function memRepo(initial: ContentPage[] = []) {
  const pages = new Map(initial.map((p) => [p.slug, p]));
  return { pages, async listPages() { return [...pages.values()]; }, async savePage(p: ContentPage) { pages.set(p.slug, p); } };
}
const now = new Date('2026-11-29T00:00:00Z');

test('every site gets a home page, footer pages and guides, with SEO text', () => {
  for (const site of seedSites(now)) {
    const pages = starterPages(site, now);
    const home = pages.find((p) => p.slug === HOME_SLUG)!;
    assert.equal(home.placement, 'none');
    assert.ok(home.seoTitle && home.seoDescription);
    assert.ok(pages.filter((p) => p.placement === 'guides').length >= 3, site.slug);
    for (const p of pages) assert.ok(!/\[Sample|\[Site admin|goes here/.test(p.body), `${site.slug}/${p.slug} has placeholder text`);
  }
});

test('starter pages fill gaps, keep edits, replace old placeholders and respect deletions', async () => {
  const site = seedSites(now)[0];
  const edited: ContentPage = { slug: 'about', kind: 'page', title: 'Our story', summary: 's', body: 'Edited by the owner.', placement: 'footer', published: true, updatedAt: 'x' };
  const placeholder: ContentPage = { ...edited, slug: 'terms', body: '[Terms of service text goes here. Have counsel review before launch.]' };
  const repo = memRepo([edited, placeholder]);
  const wrote = await addStarterPages(site, repo, now);
  assert.ok(wrote.includes(HOME_SLUG) && wrote.includes('terms') && !wrote.includes('about'));
  assert.equal(repo.pages.get('about')!.body, 'Edited by the owner.');
  assert.ok(!repo.pages.get('terms')!.body.includes('goes here'));
  repo.pages.delete('faq');
  assert.deepEqual(await addStarterPages(site, repo, now), []);
  assert.ok(!repo.pages.has('faq'));
});

test('older sites get a layout style; sensitive sites stay discreet', () => {
  const [afterh, hfriends] = seedSites(now);
  delete afterh.theme.style; delete hfriends.theme.style;
  hfriends.theme.headingFont = 'Libre Franklin'; hfriends.theme.bodyFont = 'Figtree';
  assert.ok(upgradeSiteTheme(afterh) && upgradeSiteTheme(hfriends));
  assert.equal(afterh.theme.style, 'discreet');
  assert.equal(hfriends.theme.style, 'accessible');
  assert.equal(hfriends.theme.bodyFont, 'Atkinson Hyperlegible');
  assert.equal(upgradeSiteTheme(hfriends), false);
});

test('AfterH home and FAQ pick up the "here for friends" lines unless an admin edited them', async () => {
  const site = seedSites(now).find((s) => s.slug === 'afterh')!;
  const v1 = afterhHomeAndFaqV1(site).map((d) => ({ ...d, published: true, updatedAt: 'x' }) as ContentPage);
  const repo = memRepo([v1[0], { ...v1[1], body: v1[1].body + '\nEdited.' }]);
  site.starterPages = [HOME_SLUG, 'faq'];
  const wrote = await addStarterPages(site, repo, now);
  assert.ok(wrote.includes(HOME_SLUG) && !wrote.includes('faq'));
  assert.match(repo.pages.get(HOME_SLUG)!.body, /## More than dating/);
  assert.doesNotMatch(repo.pages.get(HOME_SLUG)!.body, /partnered|married/);
  assert.match(starterPages(site, now).find((p) => p.slug === 'faq')!.body, /Can I join just to make friends\?/);
  assert.ok(!repo.pages.get('faq')!.body.includes('just to make friends'));
});

test('every site gets the app store pages: account deletion and child safety, naming the app', () => {
  for (const site of seedSites(new Date())) {
    const pages = starterPages(site, new Date());
    const del = pages.find((p) => p.slug === 'delete-account')!;
    const child = pages.find((p) => p.slug === 'child-safety')!;
    assert.ok(del && child, site.slug);
    assert.equal(del.placement, 'footer');
    assert.ok(del.body.includes(site.name) && child.body.includes(site.name), 'names the app as on the store listing');
    assert.match(del.body, /https:\/\/app\.[a-z0-9.-]+\/join\?mode=signin/, 'works without the app');
    assert.match(del.body, /6 months/, 'says what is kept and for how long');
    assert.match(child.body, /NCMEC/);
  }
});
