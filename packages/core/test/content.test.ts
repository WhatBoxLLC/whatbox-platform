import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addStarterPages, articleCategories, categorySlug, faqPairs, parseBody, parseInline, relatedArticles, seedSites, starterPages, type ContentPage } from '../src/index';

const now = new Date('2026-11-29T00:00:00Z');

test('body parser: headings, lists, Q&A, paragraphs', () => {
  const blocks = parseBody('Intro text.\n\n## Section\nFirst para.\n\n- one\n- two\n\nIs it free?\nYes.\n\nLead in:\n- a\n- b');
  assert.deepEqual(blocks.map((b) => b.type), ['paragraph', 'heading', 'paragraph', 'list', 'titled', 'paragraph', 'list']);
  assert.deepEqual(parseInline('See [this](/faq), **bold** and [bad](javascript:alert(1)).').map((r) => r.type), ['text', 'link', 'text', 'bold', 'text', 'text', 'text']);
});

test('faq pairs come from question titles', () => {
  const p = { body: 'Is it free?\nYes.\n\nWho runs it?\nWhatBox.\n\nNot a question\nText' } as ContentPage;
  assert.deepEqual(faqPairs(p).map((f) => f.q), ['Is it free?', 'Who runs it?']);
});

for (const site of seedSites(now)) {
  test(`${site.slug}: article library is large, linked and well formed`, () => {
    const pages = starterPages(site, now);
    const slugs = new Set(pages.map((p) => p.slug));
    assert.equal(slugs.size, pages.length, 'duplicate slugs');
    const guides = pages.filter((p) => p.placement === 'guides');
    assert.ok(guides.length >= 18, `${site.slug} has ${guides.length} guides`);
    assert.ok(articleCategories(pages).length >= 4);
    for (const g of guides) {
      const where = `${site.slug}/${g.slug}`;
      assert.match(g.slug, /^[a-z0-9][a-z0-9-]{0,60}$/, where);
      assert.ok(g.seoTitle && g.seoTitle.length <= 75, `${where} SEO title ${g.seoTitle?.length}`);
      assert.ok(g.seoDescription && g.seoDescription.length >= 80 && g.seoDescription.length <= 170, `${where} SEO description ${g.seoDescription?.length}`);
      assert.ok(g.category, where);
      for (const r of g.related ?? []) assert.ok(slugs.has(r), `${where} related ${r} missing`);
      for (const b of parseBody(g.body)) {
        const texts = b.type === 'list' ? b.items : b.type === 'titled' ? [b.title, b.text] : [b.text];
        for (const t of texts) for (const r of parseInline(t)) {
          if (r.type !== 'link') continue;
          if (r.href.startsWith('/')) assert.ok(slugs.has(r.href.slice(1)) || r.href === '/guides', `${where} links to missing ${r.href}`);
          else assert.match(r.href, /^https:\/\//, `${where} ${r.href}`);
        }
      }
      if (g.notice) assert.match(g.reviewedAt ?? '', /^\d{4}-\d{2}-\d{2}$/, `${where} needs a reviewed date`);
      for (const s of g.sources ?? []) assert.match(s.url, /^https:\/\//, where);
      assert.ok(!/\bmidget/i.test(g.body + g.title), `${where} uses a slur`);
      assert.ok(relatedArticles(g, pages).length === 3, where);
    }
    assert.equal(categorySlug('Community & wellbeing'), 'community-and-wellbeing');
  });
}

test('AfterH says plainly there is no cure', () => {
  const pages = starterPages(seedSites(now).find((s) => s.slug === 'afterh')!, now);
  for (const slug of ['is-there-a-cure-for-herpes', 'herpes-vaccine-and-cure-research', 'herpes-facts', 'herpes-cure-scams', 'herpes-dating-guide', 'hsv-1-vs-hsv-2']) {
    const p = pages.find((x) => x.slug === slug)!;
    assert.match(p.body, /no cure/i, slug);
    assert.equal(p.notice, 'medical', slug);
  }
});

test('AfterH has about 50 guides, and every health guide is sourced', () => {
  const guides = starterPages(seedSites(now).find((s) => s.slug === 'afterh')!, now).filter((p) => p.placement === 'guides');
  assert.ok(guides.length >= 50, `${guides.length} guides`);
  assert.equal(new Set(guides.map((g) => g.seoTitle)).size, guides.length, 'duplicate SEO titles');
  for (const g of guides) if (g.notice === 'medical') assert.ok((g.sources ?? []).length >= 1, `${g.slug} needs sources`);
});

test('AfterH search landing pages: unique, linked, honest about the cure, FAQ markup', () => {
  const site = seedSites(now).find((s) => s.slug === 'afterh')!;
  const pages = starterPages(site, now);
  const slugs = new Set(pages.map((p) => p.slug));
  const landing = pages.filter((p) => p.placement === 'landing');
  assert.ok(landing.length >= 7);
  const titles = new Set(landing.map((p) => p.seoTitle));
  assert.equal(titles.size, landing.length, 'each landing page needs its own SEO title');
  for (const p of [...landing, pages.find((x) => x.slug === 'home')!, pages.find((x) => x.slug === 'faq')!]) {
    assert.match(p.body, /no cure/i, p.slug);
    assert.ok(!/\d[\d,.]*\s*(million|members)/i.test(p.body), `${p.slug} must not claim member counts`);
    for (const b of parseBody(p.body)) {
      const texts = b.type === 'list' ? b.items : b.type === 'titled' ? [b.title, b.text] : [b.text];
      for (const t of texts) for (const r of parseInline(t)) if (r.type === 'link' && r.href.startsWith('/') && !r.href.startsWith('/groups/')) assert.ok(slugs.has(r.href.slice(1)), `${p.slug} -> ${r.href}`);
    }
    if (p.placement === 'landing') {
      assert.ok(faqPairs(p).length >= 2 || p.slug === 'positive-singles-alternative', `${p.slug} FAQ`);
      assert.ok(p.seoTitle!.length <= 70 && p.seoDescription!.length <= 165, p.slug);
      for (const r of p.related ?? []) assert.ok(slugs.has(r), `${p.slug} related ${r}`);
    }
  }
  assert.ok(faqPairs(pages.find((x) => x.slug === 'faq')!).length >= 8);
  assert.deepEqual(parseBody('1. one\n2. two').map((b) => b.type === 'list' && b.ordered), [true]);
});

test('an unedited old AfterH home page and FAQ are upgraded; edited ones are kept', async () => {
  const { afterhLegacyHomeAndFaq } = await import('../src/articles/afterh-landing');
  const site = seedSites(now).find((s) => s.slug === 'afterh')!;
  const at = '2026-11-01T00:00:00Z';
  const [home, faq] = afterhLegacyHomeAndFaq(site).map((d) => ({ ...d, published: true, updatedAt: at }) as ContentPage);
  const edited = { ...faq, body: faq.body + '\n\nCan I bring my dog?\nYes.' };
  const pages = new Map<string, ContentPage>([['home', home], ['faq', edited]]);
  const repo = { async listPages() { return [...pages.values()]; }, async savePage(p: ContentPage) { pages.set(p.slug, p); } };
  site.starterPages = [...starterPages(site, now).map((p) => p.slug)];
  const wrote = await addStarterPages(site, repo, now);
  assert.ok(wrote.includes('home'));
  assert.ok(!wrote.includes('faq'));
  assert.match(pages.get('home')!.seoTitle!, /Herpes Dating Site/);
  assert.match(pages.get('faq')!.body, /bring my dog/);
  assert.deepEqual(await addStarterPages(site, repo, now), [], 'second deploy changes nothing');
});

test('AfterH local pages: 50 states, 25 metros and a hub, all linked, unique and honest', async () => {
  const { US_STATES, US_METROS } = await import('../src/articles/us-places');
  const site = seedSites(now).find((s) => s.slug === 'afterh')!;
  const pages = starterPages(site, now);
  const slugs = new Set(pages.map((p) => p.slug));
  const local = pages.filter((p) => p.placement === 'local' && p.slug.startsWith('herpes-dating-'));
  assert.equal(US_STATES.length, 50);
  assert.equal(US_METROS.length, 25);
  assert.equal(local.length, 75);
  assert.ok(slugs.has('herpes-dating-near-me'));
  const names = new Set(US_STATES.map((s) => s.name));
  for (const st of US_STATES) for (const nb of st.neighbors) assert.ok(names.has(nb), `${st.name} neighbour ${nb}`);
  for (const mt of US_METROS) assert.ok(names.has(mt.state) || mt.state === 'District of Columbia', mt.name);
  assert.equal(new Set(local.map((p) => p.seoTitle)).size, 75);
  assert.equal(new Set(local.map((p) => p.seoDescription)).size, 75);
  for (const p of [...local, pages.find((x) => x.slug === 'herpes-dating-near-me')!]) {
    assert.match(p.slug, /^[a-z0-9][a-z0-9-]{0,60}$/, p.slug);
    assert.ok(p.seoTitle!.length <= 70, `${p.slug} title ${p.seoTitle!.length}`);
    assert.ok(p.seoDescription!.length <= 170, `${p.slug} description ${p.seoDescription!.length}`);
    assert.match(p.body, /no cure/i, p.slug);
    assert.ok(faqPairs(p).length >= 3, p.slug);
    for (const r of p.related ?? []) assert.ok(slugs.has(r), `${p.slug} related ${r}`);
    for (const b of parseBody(p.body)) {
      const texts = b.type === 'list' ? b.items : b.type === 'titled' ? [b.title, b.text] : [b.text];
      for (const t of texts) for (const r of parseInline(t)) {
        if (r.type === 'link' && r.href.startsWith('/') && !r.href.startsWith('/groups/')) assert.ok(slugs.has(r.href.slice(1)), `${p.slug} -> ${r.href}`);
        if (r.type === 'link' && !r.href.startsWith('/')) assert.match(r.href, /^https:\/\//);
      }
    }
  }
  const tx = pages.find((p) => p.slug === 'herpes-dating-texas')!;
  assert.match(tx.body, /\[Dallas\]\(\/herpes-dating-dallas\)/);
  assert.match(tx.body, /DFW Friends/);
});

for (const [slug, prefix, hub, words] of [
  ['hfriends', 'disability-dating-', 'disability-dating-near-me', /disab/i],
  ['datealittle', 'little-people-dating-', 'little-people-dating-near-me', /little people/i],
] as const) {
  test(`${slug} local and search pages: 50 states, 25 metros, hub, keyword pages, all linked and unique`, async () => {
    const { US_STATES, US_METROS } = await import('../src/articles/us-places');
    const site = seedSites(now).find((s) => s.slug === slug)!;
    const pages = starterPages(site, now);
    const slugs = new Set(pages.map((p) => p.slug));
    assert.equal(slugs.size, pages.length, 'no duplicate slugs');
    const local = pages.filter((p) => p.placement === 'local' && p.slug.startsWith(prefix));
    const landing = pages.filter((p) => p.placement === 'landing');
    assert.equal(local.length, 75);
    assert.ok(landing.length >= 5);
    assert.ok(landing.some((p) => p.slug === hub));
    for (const st of US_STATES) assert.ok(slugs.has(prefix + st.slug), st.name);
    for (const mt of US_METROS) assert.ok(slugs.has(prefix + mt.slug), mt.name);
    const all = [...local, ...landing];
    assert.equal(new Set(all.map((p) => p.seoTitle)).size, all.length, 'unique titles');
    assert.equal(new Set(all.map((p) => p.seoDescription)).size, all.length, 'unique descriptions');
    assert.equal(new Set(local.map((p) => p.body)).size, local.length);
    for (const p of all) {
      assert.match(p.slug, /^[a-z0-9][a-z0-9-]{0,60}$/, p.slug);
      assert.ok(p.seoTitle!.length <= 70, `${p.slug} title ${p.seoTitle!.length}: ${p.seoTitle}`);
      assert.ok(p.seoDescription!.length <= 170, `${p.slug} description ${p.seoDescription!.length}`);
      assert.match(p.body, words, p.slug);
      assert.doesNotMatch(p.body, /midget|suffer|wheelchair-bound|confined to/i, p.slug);
      assert.ok(faqPairs(p).length >= 3, p.slug);
      for (const r of p.related ?? []) assert.ok(slugs.has(r), `${p.slug} related ${r}`);
      for (const b of parseBody(p.body)) {
        const texts = b.type === 'list' ? b.items : b.type === 'titled' ? [b.title, b.text] : [b.text];
        for (const t of texts) for (const r of parseInline(t)) {
          if (r.type === 'link' && r.href.startsWith('/') && !r.href.startsWith('/groups/')) assert.ok(slugs.has(r.href.slice(1)), `${p.slug} -> ${r.href}`);
          if (r.type === 'link' && !r.href.startsWith('/')) assert.match(r.href, /^https:\/\//);
        }
      }
    }
  });
}

test('local facts: HFriends Texas names its ADA center and CIL list; DateALittle Texas names LPA District 8', () => {
  const by = (s: string) => starterPages(seedSites(now).find((x) => x.slug === s)!, now);
  const hf = by('hfriends').find((p) => p.slug === 'disability-dating-texas')!;
  assert.match(hf.body, /Southwest ADA Center/);
  assert.match(hf.body, /ilru\.org\/cil-directory\/tx/);
  assert.match(hf.body, /\[Dallas\]\(\/disability-dating-dallas\)/);
  assert.match(by('hfriends').find((p) => p.slug === 'disability-dating-houston')!.body, /METROLift/);
  const dl = by('datealittle').find((p) => p.slug === 'little-people-dating-texas')!;
  assert.match(dl.body, /District 8, which covers Louisiana and Texas \(El Paso is part of District 10\)/);
  assert.doesNotMatch(by('afterh').map((p) => p.slug).join(' '), /disability-dating-|little-people-dating-/);
});
