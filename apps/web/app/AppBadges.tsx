// "Coming soon" App Store / Google Play placeholders. Not links yet: the store apps are still in review.
// Plain text badges on purpose: Apple's and Google's official badge art may only link to a live listing.
// Adult sites never get these, because explicit content stays on the web and those sites have no app.
import type { PublicSite } from '@whatbox/core';

function Phone() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M10.5 18.5h3" />
    </svg>
  );
}

export function AppBadges({ site, compact }: { site: PublicSite; compact?: boolean }) {
  if (site.mode === 'adult') return null;
  return (
    <div className={compact ? 'app-badges compact' : 'app-badges'} aria-label={`${site.name} phone apps`}>
      {!compact ? <span className="app-badges-title">Phone apps coming soon</span> : null}
      <div className="app-badges-row">
        <span className="app-badge"><Phone /><span><small>Coming soon to the</small>App Store</span></span>
        <span className="app-badge"><Phone /><span><small>Coming soon to</small>Google Play</span></span>
      </div>
    </div>
  );
}
