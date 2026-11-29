import type { Metadata } from 'next';
import { getSite, siteKey } from '../../lib/site';
import { TakedownForm } from './form';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    title: 'Report content',
    description: `Ask ${site.name} to remove a photo or profile: shared without consent, not yours, or showing someone under 18. No account needed.`,
  };
}

export default async function ReportContent() {
  const [site, key] = await Promise.all([getSite(), siteKey()]);
  const api = (process.env.PUBLIC_API_URL ?? process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
  return (
    <article className="article">
      <h1>Report content</h1>
      <p className="lead">
        Is there a photo or profile on {site.name} that shows you without your consent, uses your photos, or shows someone under 18?
        Tell us here. You do not need an account.
      </p>
      <p>We review every request as a priority and remove content while we look into it. Members who post photos of people without consent, or of anyone under 18, are removed.</p>
      <TakedownForm api={api} site={key} />
      <p className="muted">If someone is in immediate danger, contact your local police. To report images of a child, you can also contact the NCMEC CyberTipline (report.cybertip.org) in the US.</p>
    </article>
  );
}
