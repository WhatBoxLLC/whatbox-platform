import type { Metadata } from 'next';
import { articleCategories } from '@whatbox/core';
import { baseUrl, getPages, getSite } from '../../lib/site';
import { ArticleCards } from './list';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    title: 'Articles and resources',
    description: `Guides, advice and resources from ${site.name}: ${site.audience.toLowerCase()}.`,
    alternates: { canonical: `${await baseUrl()}/guides` },
  };
}

export default async function Guides() {
  const [cats, site] = await Promise.all([getPages().then(articleCategories), getSite()]);
  return (
    <section className="wrap section">
      <h1 style={{ fontSize: 40 }}>Articles and resources</h1>
      <p className="lead">Honest guides and useful links from the {site.name} team. Free to read, no account needed.</p>
      {cats.length > 1 ? (
        <nav aria-label="Topics" className="topics">{cats.map((c) => <a key={c.slug} href={`#${c.slug}`}>{c.name}</a>)}</nav>
      ) : null}
      {cats.map((c) => (
        <section key={c.slug} id={c.slug} className="topic" aria-labelledby={`h-${c.slug}`}>
          <h2 id={`h-${c.slug}`} className="section-title"><a href={`/guides/${c.slug}`}>{c.name}</a></h2>
          <ArticleCards articles={c.articles} hideCategory />
        </section>
      ))}
    </section>
  );
}
