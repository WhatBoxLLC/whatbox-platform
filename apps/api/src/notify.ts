// Verification codes by email and text. Dev logs to the console; Azure sends through
// Azure Communication Services. Messages never mention what a site is about, so a code
// arriving on a shared phone or inbox gives nothing away (sensitive sites especially).
import { EmailClient } from '@azure/communication-email';
import { SmsClient } from '@azure/communication-sms';
import { feedbackReplyContent, type MailSender, type Notifier, safetyNoticeContent, type SecurityChange, securityNoticeContent, type Site } from '@whatbox/core';
import { config } from './config';

export function codeText(site: Site, code: string) {
  return `${code} is your ${site.name} sign-in code. It expires in 10 minutes. If you didn't ask for it, ignore this message.`;
}

export const consoleNotifier: Notifier = {
  async sendCode({ site, channel, target, code }) {
    const masked = channel === 'email' ? target.replace(/^(.).*@/, '$1•••@') : '•••' + target.slice(-2);
    console.log(`[notify] ${site.slug} ${channel} ${masked} code=${config.exposeDevCodes ? code : '(hidden)'}`);
  },
  async sendSafetyNotice({ site, email, displayName }) {
    console.log(`[notify] ${site.slug} safety notice to ${email.replace(/^(.).*@/, '$1•••@')} about "${displayName}"`);
  },
  async sendFeedbackReply({ site, email }) {
    console.log(`[notify] ${site.slug} feedback reply to ${email.replace(/^(.).*@/, '$1•••@')}`);
  },
  async sendSecurityNotice({ site, email, change }) {
    console.log(`[notify] ${site.slug} security notice to ${email.replace(/^(.).*@/, '$1•••@')}: ${change}`);
  },
  async sendAdminCode({ email, code }) {
    console.log(`[notify] admin ${email.replace(/^(.).*@/, '$1•••@')} code=${config.exposeDevCodes ? code : '(hidden)'}`);
  },
};

// Dev: announcement emails are logged (address masked), never sent.
export const consoleMailer: MailSender = {
  async send({ site, to, subject }) {
    const id = 'dev_' + Math.random().toString(36).slice(2);
    console.log(`[mail] ${site.slug} ${mask(to)} "${subject}" id=${id}`);
    return { messageId: id };
  },
};

export class AcsNotifier implements Notifier, MailSender {
  private email: EmailClient;
  private sms: SmsClient;
  constructor(
    connectionString: string,
    // Site id or site domain -> verified sender, e.g. {"afterh.com":"DoNotReply@mail.afterh.com"};
    // "*" is the fallback (Azure's shared sender) and "admin" the sender for admin codes.
    private emailFrom: Record<string, string>,
    private smsFrom: Record<string, string>, // site id -> number; "*" is the shared toll-free number
  ) {
    this.email = new EmailClient(connectionString);
    this.sms = new SmsClient(connectionString);
  }

  canText(site: Site) {
    return !!(this.smsFrom[site.id] ?? this.smsFrom['*']);
  }

  async sendCode({ site, channel, target, code }: Parameters<Notifier['sendCode']>[0]) {
    if (channel === 'email') {
      const from = this.siteSender(site);
      if (!from) throw new Error(`No email sender configured for ${site.id}`);
      const messageId = await this.sendEmail(`${site.slug} email ${mask(target)}`, from, {
        senderAddress: from,
        recipients: { to: [{ address: target }] },
        content: {
          subject: `Your ${site.name} code: ${code}`,
          plainText: codeText(site, code),
          html: `<p style="font:16px/1.5 sans-serif">Your ${escapeHtml(site.name)} sign-in code is</p>
<p style="font:700 28px/1.2 monospace;letter-spacing:4px">${code}</p>
<p style="font:14px/1.5 sans-serif;color:#555">It expires in 10 minutes. If you didn't ask for it, you can ignore this email.</p>`,
        },
      });
      return { messageId };
    }
    const from = this.smsFrom[site.id] ?? this.smsFrom['*'];
    if (!from) throw new Error(`No SMS number configured for ${site.id}`);
    const [res] = await this.sms.send({ from, to: [target], message: codeText(site, code) });
    if (!res.successful) throw new Error(`SMS send failed: ${res.httpStatusCode} ${res.errorMessage ?? ''}`);
  }

  // Announcement email from the site's own sender, with one-click unsubscribe headers.
  async send({ site, to, subject, html, text, headers }: Parameters<MailSender['send']>[0]) {
    const from = this.siteSender(site);
    if (!from) throw new Error(`No email sender configured for ${site.id}`);
    const id = await this.sendEmail(`${site.slug} announcement ${mask(to)}`, from, {
      senderAddress: from,
      recipients: { to: [{ address: to }] },
      content: { subject, html, plainText: text },
      headers,
      disableUserEngagementTracking: true, // no open or click tracking
    });
    return { messageId: id };
  }

  async sendAdminCode({ email, code }: { email: string; code: string }) {
    const from = this.emailFrom['admin'] ?? this.emailFrom['*'];
    if (!from) throw new Error('No admin email sender configured');
    await this.sendEmail(`admin email ${mask(email)}`, from, {
      senderAddress: from,
      recipients: { to: [{ address: email }] },
      content: { subject: `WhatBox admin code: ${code}`, plainText: `${code} is your WhatBox admin sign-in code. It expires in 10 minutes.` },
    });
  }

  async sendSafetyNotice({ site, email, displayName }: { site: Site; email: string; displayName: string }) {
    const from = this.siteSender(site);
    if (!from) throw new Error(`No email sender configured for ${site.id}`);
    const c = safetyNoticeContent(site, displayName);
    await this.sendEmail(`${site.slug} safety notice ${mask(email)}`, from, {
      senderAddress: from,
      recipients: { to: [{ address: email }] },
      content: { subject: c.subject, plainText: c.text, html: c.html },
    });
  }

  async sendFeedbackReply({ site, email, reply, url }: { site: Site; email: string; reply: string; url: string }) {
    const from = this.siteSender(site);
    if (!from) throw new Error(`No email sender configured for ${site.id}`);
    const c = feedbackReplyContent(site, reply, url);
    await this.sendEmail(`${site.slug} feedback reply ${mask(email)}`, from, {
      senderAddress: from,
      recipients: { to: [{ address: email }] },
      content: { subject: c.subject, plainText: c.text, html: c.html },
    });
  }

  async sendSecurityNotice({ site, email, change }: { site: Site; email: string; change: SecurityChange }) {
    const from = this.siteSender(site);
    if (!from) throw new Error(`No email sender configured for ${site.id}`);
    const c = securityNoticeContent(site, change);
    await this.sendEmail(`${site.slug} security notice ${mask(email)}`, from, {
      senderAddress: from,
      recipients: { to: [{ address: email }] },
      content: { subject: c.subject, plainText: c.text, html: c.html },
    });
  }

  private siteSender(site: Site) {
    if (this.emailFrom[site.id]) return this.emailFrom[site.id];
    for (const d of site.domains ?? []) {
      const key = d.toLowerCase().replace(/^www\./, '');
      if (this.emailFrom[key]) return this.emailFrom[key];
    }
    return this.emailFrom['*'];
  }

  // Waits only for Azure to accept the message (delivery is asynchronous) and logs the outcome
  // with the address masked, so a missing code can be traced in the API log.
  private async sendEmail(label: string, from: string, message: Parameters<EmailClient['beginSend']>[0]): Promise<string> {
    try {
      const poller = await this.email.beginSend(message);
      await poller.poll();
      const st = poller.getOperationState() as { status?: string; result?: { id?: string; status?: string }; config?: { operationLocation?: string } };
      // The operation id is the messageId in Azure's delivery report. `result` is only there once Azure has finished,
      // which is nearly always later than this, so read the id from the operation's address.
      const id = st.result?.id ?? operationId(st.config?.operationLocation);
      console.log(`[notify] ${label} from ${from.replace(/^.*@/, '@')} accepted id=${id || '?'} status=${st.result?.status ?? st.status ?? '?'}`);
      if (!id) console.error(`[notify] ${label} no message id from Azure, so its delivery report can't be matched`);
      return id;
    } catch (e) {
      const err = e as { statusCode?: number; code?: string; message?: string };
      console.error(`[notify] ${label} from ${from.replace(/^.*@/, '@')} FAILED ${err.statusCode ?? ''} ${err.code ?? ''} ${err.message ?? e}`);
      throw e;
    }
  }
}

/** …/emails/operations/<id>?api-version=… -> <id> */
export function operationId(location: string | undefined): string {
  return /\/emails\/operations\/([^/?#]+)/i.exec(location ?? '')?.[1] ?? '';
}

function mask(email: string) {
  return email.replace(/^(.).*@/, '$1•••@');
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export function createNotifier(): Notifier & Partial<MailSender> {
  if (config.notifier === 'acs') {
    if (!config.acsConnectionString) throw new Error('NOTIFIER=acs needs ACS_CONNECTION_STRING.');
    return new AcsNotifier(config.acsConnectionString, parse(config.acsEmailFromJson), parse(config.acsSmsFromJson));
  }
  return consoleNotifier;
}

export interface DeliveryReport { messageId: string; status: string; detail?: string; /** the part after the @, for the log */ domain?: string }
/** Azure Event Grid's delivery report for one email, in the shape the platform takes. */
export function parseDeliveryEvents(body: unknown): { validationCode?: string; reports: DeliveryReport[] } {
  const list = Array.isArray(body) ? body : [body];
  const reports: DeliveryReport[] = [];
  let validationCode: string | undefined;
  for (const e of list as { eventType?: string; type?: string; data?: any }[]) {
    const type = e?.eventType ?? e?.type;
    if (type === 'Microsoft.EventGrid.SubscriptionValidationEvent' && typeof e.data?.validationCode === 'string') validationCode = e.data.validationCode;
    if (type === 'Microsoft.Communication.EmailDeliveryReportReceived' && typeof e.data?.messageId === 'string' && typeof e.data?.status === 'string') {
      reports.push({ messageId: e.data.messageId, status: e.data.status, detail: e.data.deliveryStatusDetails?.statusMessage, domain: typeof e.data.recipient === 'string' ? e.data.recipient.split('@')[1]?.toLowerCase() : undefined });
    }
  }
  return { validationCode, reports };
}

function parse(json: string): Record<string, string> {
  return json ? JSON.parse(json) : {};
}
