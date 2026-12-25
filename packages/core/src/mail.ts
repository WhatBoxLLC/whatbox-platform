// Announcement emails: the starting copy for each site, and the email itself (HTML + plain text).
// Rules every announcement follows, whatever the admin writes:
//  - an unsubscribe link in the footer, plus one-click unsubscribe headers for Gmail and Yahoo
//  - the site's postal address (US CAN-SPAM law)
//  - sensitive sites: nothing in the subject, preview line or footer says what the site is about
import type { Campaign, Site } from './types';
import { brandUrl } from './brand';

/** WhatBox LLC's postal address, the default footer address on WhatBox's own sites (Jeff, Nov 29 2026). */
export const WHATBOX_MAILING_ADDRESS = 'WhatBox, LLC\n3400 N. Central Expy. 110-316\nRichardson, TX 75080';

export interface CampaignCopy { subject: string; preheader: string; heading: string; body: string; buttonLabel: string }

const SIGN_IN_NOTE = 'Sign in with a one-time code sent to your email, and you\'ll stay signed in. You can also set a password or use Face ID or your fingerprint if you prefer.';

/** Starting copy for the relaunch email. Admins edit it before anything is sent. */
export function relaunchCopy(site: Site): CampaignCopy {
  if (site.settings.mode === 'sensitive') {
    // Neutral on purpose: a shared inbox or a lock-screen preview gives nothing away.
    return {
      subject: 'Your account has a fresh new look',
      preheader: 'We rebuilt everything, and your profile is waiting for you.',
      heading: 'Welcome back, {name}',
      body: [
        `We rebuilt ${site.name} from the ground up, and your account came with us.`,
        'The new site is faster, works well on your phone, and is more private than ever. Nothing about you is ever shown outside the site.',
        'For a limited time, full membership is free for everyone. That makes right now the best time to come back, refresh your profile and photos, and be one of the first people others see.',
        SIGN_IN_NOTE,
      ].join('\n\n'),
      buttonLabel: 'Sign in and update my profile',
    };
  }
  if (site.slug === 'hfriends') {
    return {
      subject: `${site.name} is back, all new, and free for now`,
      preheader: 'Your profile came with us. Update it and be one of the first people members see.',
      heading: 'Welcome back, {name}',
      body: [
        `${site.name} has been completely rebuilt, and your profile came with us.`,
        'The new site is faster, easier to use on your phone or computer, and still a place where people see you first.',
        'For a limited time, full membership is free for everyone. Come back now, add a new photo, update your profile and say hello. Fresh profiles are the ones people notice first.',
        SIGN_IN_NOTE,
      ].join('\n\n'),
      buttonLabel: 'Come back and update my profile',
    };
  }
  if (site.slug === 'datealittle') {
    return {
      subject: `${site.name} is back: brand new, and free for now`,
      preheader: 'Your profile is waiting. Update it and be one of the first people members see.',
      heading: 'We saved your spot, {name}',
      body: [
        `${site.name} is back, rebuilt from scratch, and your profile came with us.`,
        'The new site is faster, works beautifully on your phone, and makes it easier to find people near you.',
        'For a limited time, full membership is free for everyone. It\'s the best moment to come back, add a new photo, update your profile and be one of the first people members see.',
        SIGN_IN_NOTE,
      ].join('\n\n'),
      buttonLabel: 'Come back and update my profile',
    };
  }
  return {
    subject: `${site.name} is back, brand new, and free for now`,
    preheader: 'Your profile came with us. Update it and be one of the first people members see.',
    heading: 'Welcome back, {name}',
    body: [
      `We rebuilt ${site.name} from the ground up, and your profile came with us.`,
      'For a limited time, full membership is free for everyone, so now is the best time to come back, update your profile and be seen.',
      SIGN_IN_NOTE,
    ].join('\n\n'),
    buttonLabel: 'Sign in and update my profile',
  };
}

/** Starting copy for the second relaunch email, to members who haven't been back since the first (many never got it). */
export function relaunchAgainCopy(site: Site): CampaignCopy {
  const sensitive = site.settings.mode === 'sensitive';
  return {
    // Neutral on sensitive sites, like the first one: nothing says which site this is or what it's about.
    subject: sensitive ? 'Your account is waiting for you' : `Your ${site.name} profile is waiting for you`,
    preheader: sensitive ? 'Everything is new, and your profile is still here.' : 'The site is all new, and free for now.',
    heading: 'Your profile is still here, {name}',
    body: [
      `We recently rebuilt ${site.name}, and your profile came with us. If you missed our first email, here's the short version.`,
      sensitive
        ? 'The new site is faster, works well on your phone, and is more private than ever. Nothing about you is ever shown outside the site.'
        : 'The new site is faster and works well on your phone or computer.',
      'For a limited time, full membership is free for everyone. Come back, add a new photo and update your profile so other members can find you.',
      SIGN_IN_NOTE,
    ].join('\n\n'),
    buttonLabel: 'Sign in and update my profile',
  };
}

/** The site's member app, where people sign in. */
export function siteAppUrl(site: Site) {
  const d = (site.domains.find((x) => !x.endsWith('.localhost')) ?? site.domains[0] ?? '').replace(/^www\./, '');
  if (!d) return '';
  return d.endsWith('.localhost') || d === 'localhost' ? `http://${d}:8081` : `https://app.${d}`;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fill = (s: string, name: string) => s.replace(/\{name\}/g, name);

/** The email header: the uploaded logo (a link to the public site's /brand/logo.png, with the name as its
 *  alt text for clients that block images), or the site name in the accent color. */
export function mailLogo(site: Site): string {
  const b = site.theme.brand;
  const src = b?.logoKey ? brandUrl(site, 'logo.png') : '';
  if (!src) return esc(site.name);
  const h = 40, w = Math.min(Math.round(h * (b?.logoAspect ?? 3)), 240);
  return `<img src="${esc(src)}" alt="${esc(site.name)}" width="${w}" height="${Math.round(w / (b?.logoAspect ?? 3))}" style="display:block;border:0;outline:none;height:auto;max-width:${w}px;">`;
}

export interface RenderedMail { subject: string; html: string; text: string; headers: Record<string, string> }

export function renderCampaign(site: Site, c: Pick<Campaign, 'subject' | 'preheader' | 'heading' | 'body' | 'buttonLabel'>, o: {
  name: string; signInUrl: string; unsubscribeUrl: string; oneClickUrl?: string;
}): RenderedMail {
  const name = o.name.trim() || 'there';
  const t = site.theme;
  const address = (site.settings.mailingAddress ?? '').trim();
  const paras = fill(c.body, name).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const heading = fill(c.heading, name);
  // Sensitive sites: the footer names the site only, never its audience.
  const why = `You're getting this because you have an account on ${site.name}.`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(fill(c.subject, name))}</title></head>
<body style="margin:0;padding:0;background:${t.ground};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(fill(c.preheader, name))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${t.ground};"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${t.surface};border-radius:16px;">
<tr><td style="padding:28px 28px 8px;font:700 22px/1.3 Arial,Helvetica,sans-serif;color:${t.accent};">${mailLogo(site)}</td></tr>
<tr><td style="padding:8px 28px 0;font:700 24px/1.3 Arial,Helvetica,sans-serif;color:${t.ink};">${esc(heading)}</td></tr>
${paras.map((p) => `<tr><td style="padding:14px 28px 0;font:16px/1.6 Arial,Helvetica,sans-serif;color:${t.ink};">${esc(p).replace(/\n/g, '<br>')}</td></tr>`).join('\n')}
<tr><td style="padding:24px 28px 28px;"><a href="${esc(o.signInUrl)}" style="display:inline-block;background:${t.accent};color:#ffffff;text-decoration:none;font:700 16px/1 Arial,Helvetica,sans-serif;padding:15px 22px;border-radius:10px;">${esc(c.buttonLabel)}</a></td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;"><tr><td style="padding:16px 28px;font:12px/1.6 Arial,Helvetica,sans-serif;color:${t.sub};">
${esc(why)} <a href="${esc(o.unsubscribeUrl)}" style="color:${t.sub};">Unsubscribe from these emails</a>. You'll still get sign-in codes when you ask for them.<br>${esc(address).replace(/\n/g, '<br>')}
</td></tr></table>
</td></tr></table></body></html>`;
  const text = [
    heading, '', ...paras.flatMap((p) => [p, '']),
    `${c.buttonLabel}: ${o.signInUrl}`, '', '--',
    why, `Unsubscribe: ${o.unsubscribeUrl}`, address,
  ].join('\n');
  const headers: Record<string, string> = { 'List-Unsubscribe': `<${o.oneClickUrl ?? o.unsubscribeUrl}>` };
  if (o.oneClickUrl) headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  return { subject: fill(c.subject, name), html, text, headers };
}

/** What checks a draft before it can go out. */
export function campaignProblems(site: Site, c: Pick<Campaign, 'subject' | 'body' | 'buttonLabel'>): string[] {
  const out: string[] = [];
  if (!(site.settings.mailingAddress ?? '').trim()) out.push('Add the postal address under Site settings > Email. US law (CAN-SPAM) requires it in every announcement.');
  if (!c.subject.trim()) out.push('Add a subject.');
  if (!c.body.trim()) out.push('Add the message.');
  if (!c.buttonLabel.trim()) out.push('Add the button text.');
  return out;
}
