// Member feedback to the site's team (Dec 2026). Jeff once invited feedback from an old test account and a member
// wrote to it as an ordinary message, which nobody saw. Members now send questions, ideas and problems from
// Me → Settings → Feedback; they land in the admin's Feedback inbox for that site only (owners see their own sites,
// the Platform Admin every site), and the team's reply shows on the member's Feedback page and arrives by email.
// The checks the group chat uses (contact details, sexual, hateful and scam wording, taught words) run on every
// note, but only to flag it for the admin: a member writing to the site's team is never blocked.
import type { Site } from './types';

export type FeedbackTopic = 'question' | 'idea' | 'problem' | 'other';
export const FEEDBACK_TOPICS: { value: FeedbackTopic; label: string }[] = [
  { value: 'question', label: 'A question' },
  { value: 'idea', label: 'An idea' },
  { value: 'problem', label: 'Something isn’t working' },
  { value: 'other', label: 'Something else' },
];
export const FEEDBACK_TOPIC_LABEL: Record<FeedbackTopic, string> = { question: 'Question', idea: 'Idea', problem: 'Problem', other: 'Other' };
export const isFeedbackTopic = (v: unknown): v is FeedbackTopic => FEEDBACK_TOPICS.some((t) => t.value === v);

export const FEEDBACK_MIN = 5;
export const FEEDBACK_MAX = 2000;
/** New notes a member can send in a day (new feedback and follow-ups together). */
export const FEEDBACK_PER_DAY = 10;

/** One note in a feedback thread. byEmail is the admin who wrote it and never reaches the member. */
export interface FeedbackNote {
  id: string;
  from: 'member' | 'team';
  body: string;
  at: string;
  byEmail?: string;
  /** What the checks found in a member's note (labels), for the admin only. */
  flags?: string[];
  /** The reply was also emailed to the member (team notes only). */
  emailed?: boolean;
}

export type FeedbackStatus = 'open' | 'answered' | 'closed';

/** Kept in the site's own database, erased with the member. */
export interface Feedback {
  id: string;
  memberId: string;
  topic: FeedbackTopic;
  status: FeedbackStatus;
  createdAt: string;
  updatedAt: string;
  notes: FeedbackNote[];
  /** A team reply the member hasn't opened yet. */
  memberUnread?: boolean;
  /** A member note no admin has opened yet. */
  teamUnread?: boolean;
  /** Where they wrote from (web, ios, android): helps with "something isn't working". */
  platform?: string;
}

/** What the member sees: no admin emails, no flags. */
export interface FeedbackView {
  id: string;
  topic: FeedbackTopic;
  status: FeedbackStatus;
  createdAt: string;
  updatedAt: string;
  unread: boolean;
  notes: { id: string; from: 'member' | 'team'; body: string; at: string }[];
}

export interface AdminFeedbackRow extends Feedback {
  memberName: string;
  memberStatus?: string;
  /** Any note was flagged by the checks. */
  flagged: boolean;
}

export function feedbackView(f: Feedback): FeedbackView {
  return {
    id: f.id, topic: f.topic, status: f.status, createdAt: f.createdAt, updatedAt: f.updatedAt, unread: !!f.memberUnread,
    notes: f.notes.map((n) => ({ id: n.id, from: n.from, body: n.body, at: n.at })),
  };
}

export interface FeedbackReplyMail { subject: string; text: string; html: string }

/**
 * The email a member gets when the team answers. On sensitive sites (AfterH) the subject says nothing about the
 * site, so a shared inbox preview gives nothing away; the reply itself is the team's own words.
 */
export function feedbackReplyContent(site: Site, reply: string, url: string): FeedbackReplyMail {
  const discreet = site.settings.mode === 'sensitive';
  const subject = discreet ? 'A reply to your message' : `${site.name} replied to your feedback`;
  const intro = discreet ? 'Thanks for writing to us. Here is our reply:' : `Thanks for writing to the ${site.name} team. Here is our reply:`;
  const more = url ? `To answer, sign in and open Me → Settings → Feedback: ${url}` : 'To answer, sign in and open Me → Settings → Feedback.';
  const text = [intro, reply, more, 'Please don’t reply to this email: replies to it aren’t read.'].join('\n\n');
  const p = (s: string, extra = '') => `<p style="font:16px/1.5 sans-serif;margin:0 0 14px${extra}">${esc(s)}</p>`;
  const html = [
    p(intro),
    `<div style="font:16px/1.5 sans-serif;margin:0 0 14px;padding:12px 16px;border-left:3px solid #999;background:#f6f6f6">${reply.split(/\n{2,}/).map((x) => esc(x).replace(/\n/g, '<br>')).join('<br><br>')}</div>`,
    url ? `<p style="font:16px/1.5 sans-serif;margin:0 0 14px"><a href="${esc(url)}">Open your feedback</a> to answer.</p>` : p('To answer, sign in and open Me → Settings → Feedback.'),
    `<p style="font:13px/1.5 sans-serif;color:#666;margin:0">Please don’t reply to this email: replies to it aren’t read.</p>`,
  ].join('\n');
  return { subject, text, html };
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
