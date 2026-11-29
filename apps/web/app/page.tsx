// Public, crawlable landing page. Member profiles never appear here on sensitive sites.
// The copy comes from the site's "home" page, which the site admin edits in Owner Admin:
//   title = headline, summary = intro, SEO title/description = what search engines show,
//   body = "- " lines for the checklist, then "## Section" headings, each followed by "Title\ntext" cards.
import type { Metadata } from 'next';
import { HOME_SLUG, landingStyle, type ContentPage, type PublicSite } from '@whatbox/core';
import { appUrl, baseUrl, getPages, getSite } from '../lib/site';

type Section = { heading: string; cards: { title: string; text: string }[] };

function parseHome(home: ContentPage | undefined) {
  const checks: string[] = [];
  const sections: Section[] = [];
  for (const block of (home?.body ?? '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)) {
    if (block.startsWith('## ')) { sections.push({ heading: block.slice(3).trim(), cards: [] }); continue; }
    if (!sections.length) { block.split('\n').forEach((l) => l.trim() && checks.push(l.replace(/^[-*]\s*/, '').trim())); continue; }
    const [title, ...rest] = block.split('\n');
    sections[sections.length - 1].cards.push({ title: title.trim(), text: rest.join(' ').trim() });
  }
  return { checks, sections };
}

// Fallback copy for a site whose admin removed the home page.
function fallback(site: PublicSite): string {
  return site.mode === 'sensitive'
    ? '- No public profiles. Members are only visible after you sign in.\n\n- Every account is verified by email or phone before it can browse.'
    : '- Every account is verified by email or phone before it can browse.\n\n- Your profile is only public if you choose a public teaser.';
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

function Art({ style }: { style: string }) {
  // Decorative only: no member photos on the public page.
  if (style === 'warm') {
    return (
      <svg className="art" viewBox="0 0 360 300" aria-hidden="true">
        <circle cx="120" cy="150" r="96" fill="var(--accentSoft)" />
        <circle cx="236" cy="130" r="74" fill="var(--second)" opacity=".28" />
        <circle cx="210" cy="222" r="46" fill="var(--accent)" opacity=".18" />
        <path d="M180 214c-40-26-66-50-66-80 0-20 15-35 34-35 14 0 25 8 32 19 7-11 18-19 32-19 19 0 34 15 34 35 0 30-26 54-66 80z" fill="var(--accent)" />
        <circle cx="70" cy="62" r="10" fill="var(--second)" /><circle cx="300" cy="238" r="8" fill="var(--accent)" /><circle cx="312" cy="58" r="14" fill="var(--accentSoft)" />
      </svg>
    );
  }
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
  const faq = pages.find((p) => p.slug === 'faq');
  const ld = { '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, description: home?.seoDescription || site.audience };
  const faqLd = faq ? {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.body.split(/\n\n+/).map((qa) => { const [q, ...a] = qa.split('\n'); return { '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.join(' ') } }; }),
  } : null;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      {faqLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} /> : null}
      <div className="hero-band">
        <div className="wrap hero">
          <div className="hero-copy">
            <span className="eyebrow">{site.audience}</span>
            <h1>{home?.title || site.tagline}</h1>
            {home?.summary ? <p className="lead">{home.summary}</p> : null}
            {checks.length ? <ul className="checks">{checks.map((c) => <li key={c}>{c}</li>)}</ul> : null}
          </div>
          <div className="hero-side">
            <Art style={style} />
            <div className="card join">
              <h2>Join free</h2>
              <p className="muted" style={{ margin: 0 }}>We send a 6-digit code to confirm it is really you. Joining takes about two minutes.</p>
              <a className="btn primary" href={`${APP_URL}/join`}>Join with email or phone</a>
              <a className="btn secondary" href={`${APP_URL}/join?mode=signin`}>I already have an account</a>
              <small className="muted">Your email or number is never shown to other members.</small>
            </div>
          </div>
        </div>
      </div>

      {sections.map((s, i) => (
        <section key={s.heading} className={i % 2 === 0 ? 'band' : undefined} id={i === 0 ? 'how' : i === 1 ? 'privacy' : undefined}>
          <div className="wrap section">
            <h2 className="section-title">{s.heading}</h2>
            <div className={i === 0 ? 'cols steps' : 'cols'}>
              {s.cards.map((c, j) => i === 0 ? (
                <div key={c.title} className="step">
                  <span className="num" aria-hidden="true">{j + 1}</span><h3>{c.title}</h3><p className="muted" style={{ margin: 0 }}>{c.text}</p>
                </div>
              ) : (
                <div className="card" key={c.title}><h3>{c.title}</h3><p className="muted" style={{ margin: 0 }}>{c.text}</p></div>
              ))}
            </div>
          </div>
        </section>
      ))}

      {guides.length ? (
        <section className="wrap section" id="guides">
          <h2 className="section-title">Guides and stories</h2>
          <div className="cols">
            {guides.map((g) => (
              <article className="card guide" key={g.slug}>
                <span className="eyebrow small">{g.category}</span>
                <h3><a href={`/${g.slug}`}>{g.title}</a></h3>
                <p className="muted" style={{ margin: 0 }}>{g.summary}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {faq ? (
        <section className="wrap section narrow">
          <h2 className="section-title">Common questions</h2>
          {faq.body.split(/\n\n+/).map((qa, i) => {
            const [q, ...a] = qa.split('\n');
            return <details key={q} open={i === 0}><summary>{q}</summary><p className="muted">{a.join(' ')}</p></details>;
          })}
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
