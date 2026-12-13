// One group's public page: what it is and where, and how to ask to join. Never who is in it.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { appUrl, baseUrl, getGroups, getSite } from '../../../lib/site';
import { Body } from '../../body';

type Props = { params: Promise<{ slug: string }> };

async function find(slug: string) {
  const site = await getSite();
  if (!site.groups) return null;
  return (await getGroups()).find((g) => g.slug === slug) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const g = await find(slug);
  if (!g) return {};
  const site = await getSite();
  const title = `${g.name}: ${g.area}`;
  const description = g.summary || `A private social group for ${g.area} on ${site.name}.`;
  const url = `${await baseUrl()}/groups/${g.slug}`;
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, type: 'website' } };
}

export default async function GroupPage({ params }: Props) {
  const { slug } = await params;
  const g = await find(slug);
  if (!g) notFound();
  const [site, app, base] = await Promise.all([getSite(), appUrl(), baseUrl()]);
  const ld = {
    '@context': 'https://schema.org', '@type': 'Organization', name: g.name, description: g.summary, url: `${base}/groups/${g.slug}`,
    areaServed: g.area, ...(g.website ? { sameAs: [g.website] } : {}),
    address: { '@type': 'PostalAddress', addressLocality: g.city, addressRegion: g.region, addressCountry: g.country },
  };
  return (
    <article className="article">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <nav aria-label="Breadcrumb" className="crumbs"><a href="/groups">Local groups</a></nav>
      {g.logoUrl && (g.logoAspect ?? 1) >= 1.6 ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- a short-lived storage link, not a static asset */}
          <img className="group-banner" src={g.logoUrl} alt={`${g.name} logo`} style={{ aspectRatio: String(g.logoAspect) }} />
          <h1>{g.name}</h1>
        </>
      ) : g.logoUrl ? (
        <div className="group-head">
          {/* eslint-disable-next-line @next/next/no-img-element -- a short-lived storage link, not a static asset */}
          <img className="group-logo" src={g.logoUrl} alt={`${g.name} logo`} width={128} height={128} />
          <h1>{g.name}</h1>
        </div>
      ) : <h1>{g.name}</h1>}
      <p className="lead" style={{ margin: 0 }}>{g.summary || g.area}</p>
      <p className="meta muted">{g.area}{g.meets ? ` · ${g.meets}` : ''}</p>
      {g.description ? <Body body={g.description} /> : null}
      <aside className="notice"><strong>Private by design.</strong> Nobody can see who is in this group. Events, announcements and the group chat are only for members an organizer has let in.</aside>
      <section className="card join-card" aria-labelledby="join-h">
        <h2 id="join-h">Ask to join</h2>
        <p className="muted" style={{ margin: 0 }}>Make a free {site.name} account, then send your request. An organizer will look at it soon. {site.signIn?.phone ? 'Your email or number is never shown to other members.' : 'Your email is never shown to other members.'}</p>
        <a className="btn primary" href={`${app}/groups/${g.slug}`}>Ask to join {g.name}</a>
      </section>
      {g.website ? <p className="muted">The group&apos;s own site: <a href={g.website} rel="noopener">{g.website.replace(/^https:\/\//, '')}</a></p> : null}
    </article>
  );
}
