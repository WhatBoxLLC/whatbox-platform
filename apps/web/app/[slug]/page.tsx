import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { categorySlug, faqPairs, HOME_SLUG, readingMinutes, relatedArticles } from '@whatbox/core';
import { appUrl, baseUrl, getPage, getPages, getSite } from '../../lib/site';
import { Body } from '../body';

type Props = { params: Promise<{ slug: string }> };

const longDate = (d: string) => new Date(d.length === 10 ? d + 'T12:00:00Z' : d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = slug === HOME_SLUG ? null : await getPage(slug);
  if (!page) return {};
  const title = page.seoTitle || page.title;
  const siteName = (await getSite()).name;
  const description = page.seoDescription || page.summary;
  const url = `${await baseUrl()}/${page.slug}`;
  return {
    title: { absolute: title.length > 50 || title.includes(` | ${siteName}`) ? title : `${title} | ${siteName}` },
    description,
    alternates: { canonical: url },
    ...(page.noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: { title, description, url, type: page.kind === 'article' ? 'article' : 'website', ...(page.kind === 'article' ? { modifiedTime: page.updatedAt } : {}) },
    twitter: { card: 'summary', title, description },
  };
}

export default async function ContentPage({ params }: Props) {
  const { slug } = await params;
  if (slug === HOME_SLUG) notFound(); // the landing copy, shown at /
  const [page, site, pages, base] = await Promise.all([getPage(slug), getSite(), getPages(), baseUrl()]);
  if (!page) notFound();
  const url = `${base}/${page.slug}`;
  const isArticle = page.kind === 'article';
  const cat = page.category ? { name: page.category, url: `/guides/${categorySlug(page.category)}` } : null;
  const org = { '@type': 'Organization', name: site.name, url: base + '/' };
  const ld: object[] = [];
  if (isArticle) {
    ld.push({
      '@context': 'https://schema.org', '@type': 'Article', headline: page.title, description: page.seoDescription || page.summary,
      dateModified: page.updatedAt, ...(page.reviewedAt ? { datePublished: page.reviewedAt } : {}),
      mainEntityOfPage: url, author: org, publisher: org, ...(cat ? { articleSection: cat.name } : {}),
      ...(page.sources?.length ? { citation: page.sources.map((s) => s.url) } : {}),
    });
    ld.push({
      '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: site.name, item: base + '/' },
        { '@type': 'ListItem', position: 2, name: 'Resources', item: base + '/guides' },
        ...(cat ? [{ '@type': 'ListItem', position: 3, name: cat.name, item: base + cat.url }] : []),
        { '@type': 'ListItem', position: cat ? 4 : 3, name: page.title, item: url },
      ],
    });
  }
  const faq = faqPairs(page);
  if (faq.length >= 2) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  const isLanding = page.placement === 'landing' || page.placement === 'local';
  const related = isArticle ? relatedArticles(page, pages) : [];
  // Search landing pages: a join card, then the page's chosen siblings (or the other landing pages).
  const siblings = isLanding
    ? [...(page.related ?? []).map((s) => pages.find((p) => p.slug === s)), ...pages.filter((p) => p.placement === 'landing')]
        .filter((p, i, all): p is NonNullable<typeof p> => !!p && p.slug !== page.slug && all.findIndex((x) => x?.slug === p.slug) === i).slice(0, page.placement === 'local' ? 6 : 3)
    : [];
  const app = isLanding ? await appUrl() : '';
  return (
    <article className="article">
      {ld.map((d, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d).replace(/</g, '\\u003c') }} />)}
      {isArticle ? (
        <nav aria-label="Breadcrumb" className="crumbs">
          <a href="/guides">Resources</a>{cat ? <> <span aria-hidden="true">/</span> <a href={cat.url}>{cat.name}</a></> : null}
        </nav>
      ) : null}
      <h1>{page.title}</h1>
      {page.summary && (isArticle || isLanding) ? <p className="lead" style={{ margin: 0 }}>{page.summary}</p> : null}
      {isArticle ? (
        <p className="meta muted">{readingMinutes(page)} min read{page.reviewedAt ? <> · Last reviewed <time dateTime={page.reviewedAt}>{longDate(page.reviewedAt)}</time></> : null}</p>
      ) : null}
      {page.notice === 'medical' ? (
        <aside className="notice"><strong>Not medical advice.</strong> This article is general information, checked against the sources listed below. Talk with your doctor or a sexual health clinic about your own situation.</aside>
      ) : page.notice === 'products' ? (
        <aside className="notice"><strong>About these links.</strong> We list products and companies members have found useful. {site.name} is not paid to include them. Check sizes, prices and fit with the seller before you buy.</aside>
      ) : null}
      <Body body={page.body} />
      {page.sources?.length ? (
        <section className="sources" aria-labelledby="sources-h">
          <h2 id="sources-h">Sources</h2>
          <ul>{page.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener">{s.title}</a></li>)}</ul>
        </section>
      ) : null}
      {related.length ? (
        <section className="related" aria-labelledby="related-h">
          <h2 id="related-h">Keep reading</h2>
          <div className="cols">
            {related.map((r) => (
              <div className="card guide" key={r.slug}>
                {r.category ? <span className="eyebrow small">{r.category}</span> : null}
                <h3><a href={`/${r.slug}`}>{r.title}</a></h3>
                <p className="muted" style={{ margin: 0 }}>{r.summary}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      {isLanding ? (
        <section className="card join-card" aria-labelledby="join-h">
          <h2 id="join-h">Join {site.name} free</h2>
          <p className="muted" style={{ margin: 0 }}>Verify with a one-time code and make your profile in about two minutes. {site.signIn?.phone ? 'Your email or number is never shown to other members.' : 'Your email is never shown to other members.'}</p>
          <a className="btn primary" href={`${app}/join`}>Join free</a>
        </section>
      ) : null}
      {siblings.length ? (
        <section className="related" aria-labelledby="more-h">
          <h2 id="more-h">More on {site.name}</h2>
          <div className="cols">
            {siblings.map((r) => (
              <div className="card guide" key={r.slug}>
                <h3><a href={`/${r.slug}`}>{r.title}</a></h3>
                <p className="muted" style={{ margin: 0 }}>{r.summary}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      <p className="article-cta"><a href={isArticle && cat ? cat.url : '/guides'}>{isArticle && cat ? `More in ${cat.name}` : 'All resources'}</a></p>
    </article>
  );
}
