'use client';
// "A new version is available" strip on the public site. It appears when a newer build has been
// deployed (see packages/core/src/update-check.ts) and never reloads on its own: Reload when it
// suits the visitor, or Later to hide it until the next update. Styled from the site's theme.
import { useEffect, useState } from 'react';
import { watchForUpdates } from '@whatbox/core/src/update-check';

const BUILD = process.env.NEXT_PUBLIC_BUILD_ID || '';
const LATER_KEY = 'whatbox.update-later';

export function UpdateBanner() {
  const [deployed, setDeployed] = useState('');
  useEffect(() => {
    if (!BUILD) return;
    return watchForUpdates({
      current: BUILD,
      onUpdate: (v) => {
        let later = '';
        try { later = sessionStorage.getItem(LATER_KEY) || ''; } catch {}
        if (v !== later) setDeployed(v);
      },
    });
  }, []);
  if (!deployed) return null;
  const later = () => {
    try { sessionStorage.setItem(LATER_KEY, deployed); } catch {}
    setDeployed('');
  };
  return (
    <div className="update-banner" role="status" aria-live="polite">
      <div className="wrap">
        <span>A new version of this site is available.</span>
        <span className="update-actions">
          <button type="button" className="update-later" onClick={later}>Later</button>
          <button type="button" className="update-reload" onClick={() => window.location.reload()}>Reload</button>
        </span>
      </div>
    </div>
  );
}
