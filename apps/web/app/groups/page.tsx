// Public groups directory: each group's name and area so people can find it, never who is in it.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { countryName, type PublicGroup } from '@whatbox/core';
import { appUrl, baseUrl, getGroups, getSite } from '../../lib/site';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    title: 'Local groups',
    description: `Private local social groups on ${site.name}. Find one near you and ask to join. Members are never listed publicly.`,
    alternates: { canonical: `${await baseUrl()}/groups` },
  };
}

export default async function Groups() {
  const [site, groups, app] = await Promise.all([getSite(), getGroups(), appUrl()]);
  // No public page until at least one group chooses to be listed publicly.
  if (!site.groups || !groups.length) notFound();
  const byPlace = new Map<string, PublicGroup[]>();
  for (const g of groups) {
    const key = g.country === 'US' ? g.region || 'United States' : countryName(g.country);
    byPlace.set(key, [...(byPlace.get(key) ?? []), g]);
  }
  return (
    <section className="wrap section">
      <h1 style={{ fontSize: 40 }}>Local groups</h1>
      <p className="lead">Social groups run by local organizers on {site.name}. Each group is private: nobody can see who is in it, and an organizer lets each new person in.</p>
      {groups.length === 0 ? (
        <div className="card" style={{ marginTop: 24 }}>
          <h2 style={{ marginTop: 0 }}>No groups listed yet</h2>
          <p className="muted">Run a local group and want a private home for it? <a href={`${app}/join`}>Join {site.name}</a> and tell us about it.</p>
        </div>
      ) : [...byPlace.entries()].map(([place, list]) => (
        <section key={place} className="topic" aria-labelledby={`h-${place}`}>
          <h2 id={`h-${place}`} className="section-title">{place}</h2>
          <div className="cols">
            {list.map((g) => (
              <div className="card guide" key={g.slug}>
                {g.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a short-lived storage link, not a static asset
                  <img className={(g.logoAspect ?? 1) >= 1.6 ? 'group-logo small wide' : 'group-logo small'} src={g.logoUrl} alt="" height={56} loading="lazy" />
                ) : null}
                <span className="eyebrow small">{g.area}</span>
                <h3><a href={`/groups/${g.slug}`}>{g.name}</a></h3>
                <p className="muted" style={{ margin: 0 }}>{g.summary}</p>
              </div>
            ))}
          </div>
        </section>
      ))}
    </section>
  );
}
