import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { articleCategories } from '@whatbox/core';
import { baseUrl, getPages, getSite } from '../../../lib/site';
import { ArticleCards } from '../list';

type Props = { params: Promise<{ topic: string }> };

const find = async (topic: string) => (await getPages().then(articleCategories)).find((c) => c.slug === topic);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { topic } = await params;
  const [cat, site] = await Promise.all([find(topic), getSite()]);
  if (!cat) return {};
  return {
    title: `${cat.name}: articles and guides`,
    description: `${cat.articles.length} ${site.name} articles on ${cat.name.toLowerCase()}: ${cat.articles.slice(0, 3).map((a) => a.title).join(', ')}.`.slice(0, 160),
    alternates: { canonical: `${await baseUrl()}/guides/${cat.slug}` },
  };
}

export default async function Topic({ params }: Props) {
  const { topic } = await params;
  const [cat, base, site] = await Promise.all([find(topic), baseUrl(), getSite()]);
  if (!cat) notFound();
  const ld = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: site.name, item: base + '/' },
      { '@type': 'ListItem', position: 2, name: 'Resources', item: base + '/guides' },
      { '@type': 'ListItem', position: 3, name: cat.name, item: `${base}/guides/${cat.slug}` },
    ],
  };
  return (
    <section className="wrap section">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <nav aria-label="Breadcrumb" className="crumbs"><a href="/guides">Resources</a></nav>
      <h1 style={{ fontSize: 40 }}>{cat.name}</h1>
      <ArticleCards articles={cat.articles} hideCategory />
    </section>
  );
}
