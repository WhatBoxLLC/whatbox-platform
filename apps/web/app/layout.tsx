import type { Metadata } from 'next';
import type { PublicSite } from '@whatbox/core';
import type { ReactNode } from 'react';
import { articleCategories, landingStyle } from '@whatbox/core';
import { appUrl, getGroups, getPages, getSite } from '../lib/site';
import { Measure } from './measure';
import { UpdateBanner } from './UpdateBanner';
import { AgeGate } from './AgeGate';
import { AppBadges } from './AppBadges';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    title: { default: `${site.name}: ${site.audience}`, template: `%s | ${site.name}` },
    description: `${site.tagline} ${site.audience.replace(/\.$/, '')}. Verified members, private photos you control.`,
    openGraph: { siteName: site.name, type: 'website' },
    robots: { index: true, follow: true },
    ...brandIcons(site.brand?.v ?? 0),
  };
}

// Favicons, Apple touch icon and the PWA manifest, made from the owner's uploads (Owner Admin > Settings > Logo and icons).
function brandIcons(v: number): Pick<Metadata, 'icons' | 'manifest'> {
  return {
    icons: {
      icon: [
        { url: `/brand/icon-32.png?v=${v}`, sizes: '32x32', type: 'image/png' },
        { url: `/brand/icon-16.png?v=${v}`, sizes: '16x16', type: 'image/png' },
        { url: `/favicon.ico?v=${v}`, sizes: '48x48' },
      ],
      apple: [{ url: `/brand/apple-touch-icon.png?v=${v}`, sizes: '180x180' }],
    },
    manifest: '/manifest.webmanifest',
  };
}

function Logo({ name, accent, second, brand }: { name: string; accent: string; second: string; brand?: PublicSite['brand'] }) {
  if (brand?.logo) {
    // The uploaded wordmark replaces the ring and name. 54 px tall (42 on phones); very wide logos are capped in width by CSS.
    return (
      <a href="/" className="brand brand-logo" aria-label={`${name} home`}>
        <img src={`/brand/logo.png?v=${brand.v}`} alt={name} height={54} width={Math.round(54 * brand.logo.aspect)} />
      </a>
    );
  }
  return (
    <a href="/" className="brand">
      <svg width="32" height="32" viewBox="0 0 34 34" aria-hidden="true">
        <circle cx="13" cy="17" r="10" fill="none" stroke={accent} strokeWidth="3" />
        <circle cx="21" cy="17" r="10" fill="none" stroke={second} strokeWidth="3" />
      </svg>
      {name}
    </a>
  );
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const site = await getSite();
  const pages = await getPages();
  const publicGroups = site.groups ? await getGroups() : [];
  const t = site.theme;
  const vars = {
    '--ground': t.ground, '--surface': t.surface, '--ink': t.ink, '--sub': t.sub, '--line': t.line, '--accent': t.accent,
    '--accentSoft': t.accentSoft, '--second': t.second, '--heading': `'${t.headingFont}'`, '--body': `'${t.bodyFont}'`, '--radius': t.radius + 'px',
  } as React.CSSProperties;
  const app = await appUrl();
  const style = landingStyle(site);
  const footer = pages.filter((p) => p.placement === 'footer');
  const topics = articleCategories(pages);
  const search = pages.filter((p) => p.placement === 'landing');
  return (
    <html lang="en">
      <head>
        {t.fontsHref ? <link rel="stylesheet" href={t.fontsHref} /> : null}
        {/* "Restricted to Adults" label: lets parental-control software and filters recognise the site. */}
        {site.mode === 'adult' ? <meta name="rating" content="RTA-5042-1996-1400-1577-RTA" /> : null}
      </head>
      <body style={vars} className={`style-${style}`}>
        <a className="skip" href="#main">Skip to main content</a>
        <UpdateBanner />
        {site.mode === 'adult' ? <AgeGate name={site.name} /> : null}
        <header className="top">
          <div className="wrap">
            <Logo name={site.name} accent={t.accent} second={t.second} brand={site.brand} />
            <nav className="nav" aria-label="Main">
              <a className="hide-sm" href="/#how">How it works</a>
              <a className="hide-sm" href="/#privacy">{style === 'discreet' ? 'Privacy' : style === 'accessible' ? 'Built for everyone' : 'Why us'}</a>
              <a className="hide-sm" href="/guides">Resources</a>
              <a className="btn secondary" href={`${app}/join?mode=signin`}>Sign in</a>
              <a className="btn primary" href={`${app}/join`}>Join free</a>
            </nav>
          </div>
        </header>
        {/* Page counts, and the cookie choice: in the page flow under the header, so it never covers Join or Sign in. */}
        <Measure api={(process.env.PUBLIC_API_URL ?? process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '')} site={site.slug} tags={site.googleTags} pixel={site.metaPixel} reddit={site.redditPixel} consent={site.cookieConsent} />
        <main id="main" tabIndex={-1}>{children}</main>
        <footer className="footer">
          <div className="wrap">
            <strong className="footer-name">{site.name}</strong>
            <span>{site.audience.replace(/\.$/, '')}. Part of the WhatBox network.</span>
            {search.length ? (
              <nav aria-label={site.name} className="footer-search">
                {search.map((p) => <a key={p.slug} href={`/${p.slug}`}>{p.category || p.title}</a>)}
              </nav>
            ) : null}
            {topics.length ? (
              <nav aria-label="Resources" className="footer-topics">
                <a href="/guides"><strong>Resources</strong></a>
                {site.groups && publicGroups.length ? <a href="/groups">Local groups</a> : null}
                {topics.map((c) => <a key={c.slug} href={`/guides/${c.slug}`}>{c.name}</a>)}
              </nav>
            ) : null}
            <nav aria-label="Footer">
              {footer.map((p) => <a key={p.slug} href={`/${p.slug}`}>{p.title}</a>)}
              {/* Members write to the site's team from the app (sign in first); the answer comes back there and by email. */}
              <a href={`${app}/feedback`}>Member feedback</a>
              {site.mode === 'adult' ? <a href="/report-content">Report content</a> : null}
            </nav>
            <AppBadges site={site} />
            <small>© {new Date().getFullYear()} WhatBox, LLC</small>
          </div>
        </footer>
      </body>
    </html>
  );
}
