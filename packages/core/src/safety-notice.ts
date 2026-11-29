// The safety notice sent to a member's contacts when an admin suspends that member.
// Wording is factual and neutral ("removed for violating our safety guidelines"): it never says
// why, never accuses, and names only the display name the contact already knows.
// On sensitive sites (AfterH) the subject and opening lines say nothing about the site, so the
// inbox preview on a shared screen gives nothing away.
import type { Site } from './types';

export interface SafetyNoticeContent { subject: string; text: string; html: string }

const TIPS = [
  'Never send money, gift cards, crypto or bank details to someone you have not met in person.',
  'Be careful if they contact you on another app, by phone or by email. You do not have to reply.',
  'Do not share your home address, workplace or financial information.',
  'If they get in touch again, on the site or anywhere else, block them and tell us.',
];

export function safetyNoticeContent(site: Site, displayName: string): SafetyNoticeContent {
  const discreet = site.settings.mode === 'sensitive';
  const subject = discreet ? 'A safety notice for your account' : `A safety notice from ${site.name}`;
  const opening = discreet
    ? 'For your safety, we are letting you know that a member you exchanged messages with has been removed.'
    : `For your safety, we are letting you know that a member you exchanged messages with on ${site.name} has been removed.`;
  const paras = [
    opening,
    `The member's display name was "${displayName}". Their account was removed for violating our safety guidelines.`,
    'We recommend being very careful about any further contact with this person.',
  ];
  const report = discreet
    ? 'If anything about your conversations worried you, sign in and use Report on any profile or message, and our safety team will review it.'
    : `If anything about your conversations worried you, use Report on any profile or message on ${site.name}, and our safety team will review it.`;
  const footer = 'This is a safety notice about your account, so it is sent even if you have turned off other emails.';
  const text = [...paras, 'Safety tips:', ...TIPS.map((t) => `- ${t}`), report, footer].join('\n\n');
  const p = (s: string, extra = '') => `<p style="font:16px/1.5 sans-serif;margin:0 0 14px${extra}">${esc(s)}</p>`;
  const html = [
    ...paras.map((s) => p(s)),
    p('Safety tips:', ';font-weight:700'),
    `<ul style="font:16px/1.5 sans-serif;margin:0 0 14px;padding-left:20px">${TIPS.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`,
    p(report),
    `<p style="font:13px/1.5 sans-serif;color:#666;margin:0">${esc(footer)}</p>`,
  ].join('\n');
  return { subject, text, html };
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
