# Email sending limits

Azure Communication Services starts every custom email domain at a low limit: about **30 emails a
minute and 100 an hour**. Sign-in codes and announcement emails share it.

The API stays under it on its own:

| Setting (API env) | Default | Meaning |
| --- | --- | --- |
| `MAIL_HOURLY_LIMIT` | 100 | Azure's hourly limit |
| `MAIL_CODE_RESERVE` | 30 | Kept free every hour for sign-in codes |
| `MAIL_PER_MINUTE` | 20 | Announcements per minute, below Azure's 30 |

So announcements go out at about **70 an hour**. The relaunch email to about 5,200 imported members
takes roughly 3 days at that pace (75 hours), running day and night. Codes are never held back.

When Azure raises the limit, set `MAIL_HOURLY_LIMIT` (and `MAIL_PER_MINUTE`) to match in
`infra/main.bicep` and redeploy.

## Asking Azure to raise the limit

Azure portal > **Help + support** > **Create a support request**:

- Issue type: **Technical**
- Subscription: the WhatBox subscription
- Service: **Azure Communication Services**
- Resource: `whatbox-prod-acs-…`
- Summary: `Increase email sending limits for custom domains`
- Problem type: **Email** > **Increase email sending limits**

Text to paste in the description (fill in the brackets):

> We are WhatBox LLC. We run three member websites (afterh.com, hfriends.com, datealittle.com) on
> Azure Communication Services Email, resource whatbox-prod-acs-[suffix], email service
> whatbox-prod-email. Each site sends from its own verified custom domain: mail.afterh.com,
> mail.hfriends.com and mail.datealittle.com (SPF and DKIM verified).
>
> We send two kinds of email: one-time sign-in codes (our sites have no passwords, so every sign-in
> needs a code) and occasional announcements to existing members, starting with a relaunch notice to
> about 5,200 members who had accounts on the previous versions of these sites.
>
> Please raise our limit to [1,000] emails per hour and [100] per minute. Expected volume: about
> [5,200] announcement emails once over a few days, then [500–1,500] sign-in codes and notices a day.
>
> How we keep the list clean: every announcement has a visible unsubscribe link and one-click
> List-Unsubscribe headers; unsubscribes are honored immediately. We process delivery reports through
> Event Grid: a hard bounce marks the address invalid and it is never emailed again; a campaign pauses
> itself if more than 8% of its emails bounce. We never send to deleted, suspended or flagged
> accounts. No purchased lists; every recipient created an account on our sites.
>
> Contact: [name, email, phone].

Azure usually asks to see bounce and complaint rates first, so it helps to send part of the relaunch
at the default pace before asking.

## Delivery reports (bounces)

Hard bounces are only seen if Event Grid sends Azure's delivery reports to the API. Run the
**Custom domains** workflow once per environment with step `email-events` (after deploying a build that
includes the bounce handling). See `infra/scripts/email-domain.sh`.
