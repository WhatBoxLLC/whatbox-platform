'use client';
// The public "Report content" form. Anyone can use it, with or without an account.
import { useRef, useState } from 'react';

export function TakedownForm({ api, site }: { api: string; site: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [error, setError] = useState('');
  // Spam checks: bots fill the hidden "website" field, or send within a second or two of loading.
  const openedAt = useRef(Date.now());
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState('busy'); setError('');
    try {
      const res = await fetch(api + '/v1/site/takedown', {
        method: 'POST', credentials: 'omit',
        headers: { 'Content-Type': 'application/json', 'X-Site': site },
        body: JSON.stringify({ name: f.get('name'), contact: f.get('contact'), where: f.get('where'), details: f.get('details'), aboutMe: f.get('aboutMe') === 'on', website: f.get('website') ?? '', elapsedMs: Date.now() - openedAt.current }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        throw new Error(b?.message || 'Something went wrong. Please try again.');
      }
      setState('sent');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setState('idle');
    }
  }
  if (state === 'sent') {
    return <p className="notice" role="status">Thank you. Our team has your request and will look at it as a priority. We will reply by email.</p>;
  }
  return (
    <form className="form" onSubmit={submit}>
      {/* Not for people: hidden from view and from screen readers. Bots that fill it are ignored. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <label>Your name (optional)<input name="name" maxLength={80} autoComplete="name" /></label>
      <label>Your email address<input name="contact" type="email" required maxLength={200} autoComplete="email" /></label>
      <label>Where is it? (the member's display name, or a link to the profile or photo)<input name="where" maxLength={500} /></label>
      <label>What should be removed, and why?<textarea name="details" required minLength={10} maxLength={2000} rows={6} /></label>
      <label className="check"><input type="checkbox" name="aboutMe" /> I am the person shown in it</label>
      {error ? <p className="error" role="alert">{error}</p> : null}
      <button className="btn primary" type="submit" disabled={state === 'busy'}>{state === 'busy' ? 'Sending…' : 'Send request'}</button>
    </form>
  );
}
