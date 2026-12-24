// What happened to each sign-in code, so "my code never arrived" can be answered. One row per code sent (or
// refused), kept 30 days. The address is stored only as the site's lookup hash plus an encrypted, masked copy
// (j•••@gmail.com); the code itself is never kept here.

export type CodeSendStatus =
  | 'sending' // about to hand it to Azure
  | 'accepted' // Azure took it; no answer from the person's mail server yet
  | 'delivered' // their mail server took it (it can still land in spam)
  | 'failed' // it didn't arrive; see `problem`
  | 'blocked'; // not sent: too many codes asked for
export type CodeProblem =
  | 'no_mailbox' | 'no_domain' | 'mailbox_full' | 'expired' | 'spam' | 'suppressed' | 'refused' | 'not_sent' | 'too_many' | 'too_many_network';

export interface CodeSend {
  id: string; // the verification id, or blk_… for a refused request
  channel: 'email' | 'phone';
  targetHash: string;
  maskedEnc: string;
  at: string;
  status: CodeSendStatus;
  problem?: CodeProblem;
  detail?: string; // the mail server's own words, with any address removed
  messageId?: string; // Azure's id, to match its delivery report
  reportedAt?: string; // when Azure told us the result
  usedAt?: string; // the code was entered correctly
}
export type CodeSendPatch = Partial<Pick<CodeSend, 'status' | 'problem' | 'detail' | 'messageId' | 'reportedAt' | 'usedAt'>>;

export interface AdminCodeSend {
  id: string; sentTo: string; channel: 'email' | 'phone'; at: string; status: CodeSendStatus; reason: string; detail?: string; used: boolean;
}

export const CODE_SENDS_KEEP_DAYS = 30;

/** Azure's delivery report (status + the mail server's message) as one of our outcomes. Null: nothing to record. */
export function codeOutcome(status: string, detail?: string): { status: 'delivered' | 'failed'; problem?: CodeProblem } | null {
  const st = status.toLowerCase(), d = (detail ?? '').toLowerCase();
  if (st === 'delivered') return { status: 'delivered' };
  if (st === 'suppressed') return { status: 'failed', problem: 'suppressed' };
  if (st === 'quarantined' || st === 'filteredspam') return { status: 'failed', problem: 'spam' };
  if (st !== 'bounced' && st !== 'failed') return null; // e.g. Expanded (a distribution list)
  if (/\b5\.4\.310\b|domain .*(?:not exist|not found)|nxdomain/.test(d)) return { status: 'failed', problem: 'no_domain' };
  if (/\b[45]\.2\.2\b|over ?quota|mailbox (?:is )?full|out of storage|insufficient storage/.test(d)) return { status: 'failed', problem: 'mailbox_full' };
  if (/\b5\.4\.300\b|message expired/.test(d)) return { status: 'failed', problem: 'expired' };
  if (/\b5\.1\.(?:1|10)\b|user unknown|no such user|(?:mailbox|address|account|recipient).*(?:not exist|not found)/.test(d)) return { status: 'failed', problem: 'no_mailbox' };
  if (/\bspam\b|\b5\.7\.\d+\b|blocked|blacklist|reputation/.test(d)) return { status: 'failed', problem: 'spam' };
  return { status: 'failed', problem: 'refused' };
}

/** The mail server's message without any address in it (they often quote the recipient back). */
export function cleanDeliveryDetail(detail: string | undefined): string | undefined {
  const s = (detail ?? '').replace(/[^\s<>"'(),;:=]+@[^\s<>"'(),;:]+/g, '(address)').replace(/\s+/g, ' ').trim().slice(0, 200);
  return s || undefined;
}

const ADMIN: Record<CodeProblem, string> = {
  no_mailbox: "That mailbox doesn't exist. Usually a typo before the @.",
  no_domain: "The part after the @ doesn't exist. Usually a typo, like gmial.com.",
  mailbox_full: 'Their mailbox is full, so it takes no new email.',
  expired: "Their mail server didn't take the email in time. Check the part after the @ for a typo; otherwise their mail provider is slow or holding our email back.",
  spam: 'Their mail provider blocked it as spam or by its own rules.',
  suppressed: 'This address bounced before, so Azure is not sending to it for now. Check for a typo, or use another address.',
  refused: 'Their mail server refused it.',
  not_sent: "Azure didn't take the email, so it never left. This one is on our side.",
  too_many: 'Not sent: more than 5 codes in an hour for this address. They can try again an hour later.',
  too_many_network: 'Not sent: too many codes asked for from their network in an hour. They can try again later.',
};
export function codeSendReason(c: Pick<CodeSend, 'status' | 'problem' | 'usedAt' | 'messageId'>): string {
  if (c.usedAt) return 'Arrived. They entered this code.';
  if (c.status === 'delivered') return "Their mail server took it, but the code wasn't used. If they can't see it, it's in spam, junk or another folder.";
  if (c.status === 'accepted' && !c.messageId) return "Sent, but whether it arrived wasn't recorded.";
  if (c.status === 'accepted') return 'Sent. No answer from their mail server yet.';
  if (c.status === 'sending') return 'Being sent.';
  return ADMIN[c.problem ?? 'refused'];
}

/** What the person waiting for the code sees. */
const MEMBER: Partial<Record<CodeProblem, string>> = {
  no_mailbox: "That email address doesn't seem to exist. Go back and check the spelling.",
  no_domain: "That email address doesn't seem to exist. Go back and check the part after the @.",
  mailbox_full: 'Your mailbox is full, so our email was turned away. Make some room, or go back and use another email address.',
  suppressed: "We can't deliver to that address right now. Go back and check the spelling, or use another email address.",
};
export function codeProblemForMember(p: CodeProblem | undefined): string {
  return MEMBER[p ?? 'refused'] ?? "Your email provider didn't accept our email. Go back and check the address, or use another one.";
}

/** Sign-up screen: `problem` is set only when we know the code won't arrive. */
export interface CodeStatus { state: 'sent' | 'delivered' | 'failed'; problem?: string }
