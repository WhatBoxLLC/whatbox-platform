// Public, crawlable landing page. Member profiles never appear here on sensitive sites.
// The copy comes from the site's "home" page, which the site admin edits in Owner Admin:
//   title = headline, summary = intro, SEO title/description = what search engines show,
//   body = "- " lines for the checklist, then "## Section" headings, each followed by "Title\ntext" cards
//   and/or plain paragraphs and "- " lists (shown as text under the cards; links work).
import type { Metadata } from 'next';
import { faqPairs, HOME_SLUG, landingStyle, parseBody, type ContentPage, type PublicSite } from '@whatbox/core';
import { Body, Rich } from './body';
import { appUrl, baseUrl, getPages, getSite } from '../lib/site';
import { AppBadges } from './AppBadges';
import { ArcadeScene, EveningScene, FriendsScene, MeetupScene } from './scenes';

type Section = { heading: string; cards: { title: string; text: string }[]; prose: string[] };

function parseHome(home: ContentPage | undefined) {
  const checks: string[] = [];
  const sections: Section[] = [];
  for (const block of (home?.body ?? '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)) {
    if (block.startsWith('## ')) { sections.push({ heading: block.slice(3).trim(), cards: [], prose: [] }); continue; }
    if (!sections.length) { block.split('\n').forEach((l) => l.trim() && checks.push(l.replace(/^[-*]\s*/, '').trim())); continue; }
    const cur = sections[sections.length - 1];
    const [first] = parseBody(block);
    if (first?.type === 'titled') cur.cards.push({ title: first.title, text: first.text });
    else cur.prose.push(block);
  }
  return { checks, sections };
}

// Fallback copy for a site whose admin removed the home page.
function fallback(site: PublicSite): string {
  const by = site.signIn?.phone ? 'email or phone' : 'email';
  return site.mode === 'sensitive'
    ? `- No public profiles. Members are only visible after you sign in.\n\n- Every account is verified by ${by} before it can browse.`
    : `- Every account is verified by ${by} before it can browse.\n\n- Your profile is only public if you choose a public teaser.`;
}

export async function generateMetadata(): Promise<Metadata> {
  const [site, pages] = await Promise.all([getSite(), getPages()]);
  const home = pages.find((p) => p.slug === HOME_SLUG);
  return {
    title: { absolute: home?.seoTitle || `${site.name}: ${site.audience}` },
    description: home?.seoDescription || `${site.tagline} ${site.audience}.`,
    alternates: { canonical: (await baseUrl()) + '/' },
  };
}

function Art({ style, image, alt }: { style: string; image?: string; alt?: string }) {
  // Stock or illustrated people only, never member photos, and no imagery at all on sensitive sites.
  if (style === 'discreet') return null;
  if (image && /^(https:\/\/|\/(?!\/))\S+$/.test(image)) return <img className="scene photo" src={image} alt={alt ?? ''} />;
  if (style === 'accessible') return <FriendsScene />;
  if (style === 'warm') return <MeetupScene />;
  if (style === 'evening') return <EveningScene />;
  if (style === 'arcade') return <ArcadeScene />;
  return null;
}

export default async function Home() {
  const site = await getSite();
  const pages = await getPages();
  const APP_URL = await appUrl();
  const style = landingStyle(site);
  const home = pages.find((p) => p.slug === HOME_SLUG);
  const { checks, sections } = parseHome(home ?? { body: fallback(site) } as ContentPage);
  const guides = pages.filter((p) => p.placement === 'guides');
  const featured = guides.slice(0, 6);
  const base = await baseUrl();
  const faq = pages.find((p) => p.slug === 'faq');
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url: base + '/', description: home?.seoDescription || site.audience },
    { '@context': 'https://schema.org', '@type': 'Organization', name: site.name, url: base + '/', parentOrganization: { '@type': 'Organization', name: 'WhatBox, LLC' } },
  ];
  const faqItems = faq ? parseBody(faq.body).flatMap((b) => (b.type === 'titled' ? [b] : [])) : [];
  const pairs = faq ? faqPairs(faq) : [];
  const faqLd = pairs.length ? {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: pairs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  } : null;
  return (
    <>
      {ld.map((d, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d).replace(/</g, '\\u003c') }} />)}
      {faqLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd).replace(/</g, '\\u003c') }} /> : null}
      <div className="hero-band">
        <div className="wrap hero">
          <div className="hero-copy">
            <span className="eyebrow">{site.audience}</span>
            <h1>{home?.title || site.tagline}</h1>
            {home?.summary ? <p className="lead">{home.summary}</p> : null}
            {checks.length ? <ul className="checks">{checks.map((c) => <li key={c}>{c}</li>)}</ul> : null}
          </div>
          <div className="hero-side">
            <Art style={style} image={site.theme.heroImage} alt={site.theme.heroAlt} />
            <div className="card join">
              <h2>Join free</h2>
              <p className="muted" style={{ margin: 0 }}>We send a 6-digit code to confirm it is really you. Joining takes about two minutes.</p>
              <a className="btn primary" href={`${APP_URL}/join`}>{site.signIn?.phone ? 'Join with email or phone' : 'Join with email'}</a>
              <a className="btn secondary" href={`${APP_URL}/join?mode=signin`}>I already have an account</a>
              <small className="muted">{site.signIn?.phone ? 'Your email or number is never shown to other members.' : 'Your email is never shown to other members.'}</small>
              <AppBadges site={site} compact />
            </div>
          </div>
        </div>
      </div>

      {sections.map((s, i) => (
        <section key={s.heading} className={i % 2 === 0 ? 'band' : undefined} id={i === 0 ? 'how' : i === 1 ? 'privacy' : undefined}>
          <div className="wrap section">
            <h2 className="section-title">{s.heading}</h2>
            {s.cards.length ? <div className={i === 0 ? 'cols steps' : 'cols'}>
              {s.cards.map((c, j) => i === 0 ? (
                <div key={c.title} className="step">
                  <span className="num" aria-hidden="true">{j + 1}</span><h3>{c.title}</h3><p className="muted" style={{ margin: 0 }}><Rich text={c.text} /></p>
                </div>
              ) : (
                <div className="card" key={c.title}><h3>{c.title}</h3><p className="muted" style={{ margin: 0 }}><Rich text={c.text} /></p></div>
              ))}
            </div> : null}
            {s.prose.length ? <div className="home-prose"><Body body={s.prose.join('\n\n')} /></div> : null}
          </div>
        </section>
      ))}

      {guides.length ? (
        <section className="wrap section" id="guides">
          <h2 className="section-title">Guides and stories</h2>
          <div className="cols">
            {featured.map((g) => (
              <article className="card guide" key={g.slug}>
                <span className="eyebrow small">{g.category}</span>
                <h3><a href={`/${g.slug}`}>{g.title}</a></h3>
                <p className="muted" style={{ margin: 0 }}>{g.summary}</p>
              </article>
            ))}
          </div>
          {guides.length > featured.length ? <p style={{ margin: 0, fontWeight: 700 }}><a href="/guides">All {guides.length} articles and resources</a></p> : null}
        </section>
      ) : null}

      {faq ? (
        <section className="wrap section narrow">
          <h2 className="section-title">Common questions</h2>
          {faqItems.map((qa, i) => <details key={qa.title} open={i === 0}><summary>{qa.title}</summary><p className="muted"><Rich text={qa.text} /></p></details>)}
        </section>
      ) : null}

      <section className="cta">
        <div className="wrap">
          <div><h2>Ready when you are.</h2><p style={{ margin: 0 }}>Joining takes about two minutes.</p></div>
          <a className="btn secondary" href={`${APP_URL}/join`}>Join free</a>
        </div>
      </section>
    </>
  );
}
