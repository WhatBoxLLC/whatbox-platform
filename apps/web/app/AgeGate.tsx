'use client';
// Adult sites only: a full-screen "18 or older?" notice on the first visit, remembered for a year in a
// first-party cookie. The page underneath is still in the HTML, so search engines can read it (it is
// safe for work by design); the notice only stops a visitor from using the site until they answer.
import { useEffect, useRef, useState } from 'react';

const COOKIE = 'wb_adult_ok';

export function AgeGate({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const enter = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!document.cookie.split('; ').some((c) => c === `${COOKIE}=1`)) setOpen(true);
  }, []);
  useEffect(() => {
    if (!open) return;
    enter.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [open]);
  if (!open) return null;
  const accept = () => {
    // On the real domain the cookie covers app.<domain> too, so the member app doesn't ask again.
    const host = location.hostname.replace(/^www\./, '');
    const domain = host.includes('.') && !host.endsWith('.azurecontainerapps.io') && !/^[\d.]+$/.test(host) ? `; Domain=${host}` : '';
    document.cookie = `${COOKIE}=1; Max-Age=${365 * 86400}; Path=/; SameSite=Lax; Secure${domain}`;
    setOpen(false);
  };
  return (
    <div className="age-gate" role="dialog" aria-modal="true" aria-labelledby="age-gate-title" aria-describedby="age-gate-text">
      <div className="age-gate-card">
        <p className="age-gate-badge">18+</p>
        <h2 id="age-gate-title">Adults only</h2>
        <p id="age-gate-text">
          {name} is a community for adults in the swinger lifestyle. Members may share adult content behind sign-in.
          You must be 18 or older, and old enough to view adult content where you live, to continue.
        </p>
        <div className="age-gate-actions">
          <button ref={enter} className="btn primary" onClick={accept}>I am 18 or older. Enter</button>
          <a className="btn secondary" href="https://www.google.com" rel="noopener noreferrer">Leave</a>
        </div>
      </div>
    </div>
  );
}
