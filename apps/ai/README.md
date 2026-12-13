# WhatBox AI: shared photo and text checks

One service, run by WhatBox in its Azure account, that every WhatBox dating site and every other
WhatBox app uses to check photos and member-written text. Outside sites and apps can use it too and
are billed per check.

For each photo it answers two questions, plus an optional third:

1. **Is it adult content?** `safe`, `suggestive` (revealing clothing, suggestive poses) or `explicit`
   (nudity, sexual content). Uses Azure AI Content Safety.
2. **Does it contain contact info?** Phone numbers, email addresses, web addresses, social handles
   (WhatsApp, Snapchat, Instagram, Telegram and others) written in the photo, and any QR code.
   Uses Azure AI Vision to read text, then the same rules the dating sites use for messages, plus
   photo-only rules: digits OCR misread as letters ("(7l9)"), numbers cut off by the edge of the photo,
   7-digit local numbers, and "text me" next to a number fragment. The same text is also checked for
   sexual solicitation slang written on the photo (DTF, FWB, NSA, "send nudes", escort wording),
   returned separately as `sexualText` at no extra cost.
3. **Does it look professionally shot?** (optional, `checks=...,pro`) A 0 to 1 score for studio,
   model-shoot, stock or heavily retouched photos, with the cues seen ("studio lighting", "backdrop").
   A fake-profile hint: one professional photo means little, but a profile where every photo looks
   like a shoot often turns out fake. It judges how the photo was made, never how attractive the
   person is. Uses an Azure OpenAI vision model (gpt-4.1-mini) at low detail.

Photos are checked in memory and thrown away. WhatBox AI never stores a photo or the text read
from it. It keeps only who called it and how many photos they checked each day.

It also checks text (captions, bios, messages, usernames) for contact info, sexual wording and scam
wording with the same rules the dating sites use. See "Check text" below.

## Plugging in another app

You need two things from WhatBox: the service address and an API key. The production address is
`https://whatbox-prod-ai.politewater-1169e59a.centralus.azurecontainerapps.io`, so in the examples
below `<whatbox-ai-address>` is `whatbox-prod-ai.politewater-1169e59a.centralus.azurecontainerapps.io`. A WhatBox platform admin
makes the key in **Platform Admin → All sites and owners → WhatBox AI → Add an app or site**.
The key is shown once; keep it on your server, never in a phone app or web page.

### Check a photo

Send the photo's bytes as the request body:

```
curl -X POST "https://<whatbox-ai-address>/v1/photos/check" \
  -H "Authorization: Bearer wbai_your_key" \
  -H "Content-Type: image/jpeg" \
  --data-binary @photo.jpg
```

Or JSON, if that is easier from your code: `{"imageBase64": "<base64 of the file>"}` with
`Content-Type: application/json`.

JPEG, PNG, WebP, HEIC, AVIF and GIF are accepted, up to 10 MB.

Optional query parameters:

| Parameter | Meaning |
|---|---|
| `checks=adult`, `checks=contact`, `checks=adult,contact,pro` | Which checks to run. Default is `adult,contact`; add `pro` for the professional-photo score. Each photo counts once either way. |
| `account=<id>` | Your own label for usage reports, e.g. a customer or site id. Letters, digits, `.`, `-`, `_`. |

Answer:

```json
{
  "id": "chk_6f1c2a9e0b7d4410",
  "rating": "suggestive",
  "adult": { "checked": true, "severity": 2 },
  "contact": {
    "checked": true,
    "found": true,
    "kinds": ["phone", "qr"],
    "matches": [
      { "kind": "phone", "text": "555 123 4567" },
      { "kind": "qr", "text": "https://instagram.com/someone" }
    ]
  },
  "sexualText": { "checked": true, "found": true, "labels": ["DTF"] },
  "pro": { "checked": true, "score": 0.86, "cues": ["studio lighting", "retouched skin"] },
  "ms": 640
}
```

- `rating` is what to act on. `severity` is Azure's raw score (0, 2, 4 or 6) if you want your own cutoffs.
- `contact.kinds` can include `phone`, `email`, `url`, `handle` and `qr`. `matches` shows what was
  found so a moderator can see why.
- `sexualText.labels` names what was found ("DTF", "FWB", "NSA", "hookup", "nudes or sexting",
  "explicit wording", "paid sex or promotion"), never the text itself. Talk about sex, STDs or herpes is
  not on the list. `checked` follows the contact check.
- `pro.checked` is false when `pro` wasn't asked for, or the model declined the photo (its own
  content filter turns down some adult photos). The other answers still come back.

What the WhatBox dating sites do with the answer, as an example:

- `explicit` on a public photo, or on a site that doesn't allow explicit photos: refuse the upload.
- `suggestive` or `explicit` on an allowed photo: save it with that rating, so members who hide
  explicit photos never see it. The member can't mark it as less explicit.
- Contact info found: keep the photo hidden until a moderator approves it.
- Sexual text found (non-adult sites): the same, hidden until a moderator approves it.
- WhatBox AI unreachable: accept the photo and put it in the moderation queue as usual.

### Check text: captions, bios, messages, usernames

`POST /v1/text/check` runs the same text rules the WhatBox dating sites use on messages and profiles:

- **Contact info:** phone numbers (also spelled out, "five five five..."), emails ("jess at gmail dot com"),
  web addresses, social and gamer handles ("snap me jessfit22", "same name on IG", "@jess").
- **Sexual wording:** DTF, FWB, NSA, hookups, nudes, escort, penis size. Negated wording ("no hookups")
  and plain talk about sex or health stays clean.
- **Scam wording:** gift cards, money transfer, crypto or investment, asking for money, payment apps,
  common scam stories.
- **Username** (optional): sexual names like "7in19YO" or "HornyGuy", and handles or numbers written into it.

These are rules, not a language model: instant, nothing sent to Azure, and the text is never stored or logged.

```
curl -X POST "https://<whatbox-ai-address>/v1/text/check?account=<id>" \
  -H "Authorization: Bearer wbai_your_key" -H "Content-Type: application/json" \
  -d '{"text": "Love this jacket! Text me 555-867-5309, DTF", "name": "jessfit22"}'
```

Send `text`, `name` or both. `text` is cut at 4,000 characters, `name` at 100. Answer:

```json
{
  "id": "txt_3b9d0c1e7a2f4c55",
  "flagged": true,
  "contact": {
    "checked": true, "found": true, "kinds": ["phone"],
    "matches": [{ "kind": "phone", "text": "555-867-5309", "start": 26, "end": 38 }]
  },
  "sexualText": { "checked": true, "found": true, "labels": ["DTF"] },
  "scam": { "checked": true, "found": false, "labels": [] },
  "name": { "checked": true, "found": false, "sexual": null, "contactKinds": [] },
  "gawker": { "checked": false, "score": 0, "category": "none", "cues": [] },
  "ms": 1
}
```

- `flagged` is true when any of contact, sexual wording, scam wording or the username found something.
- `contact.kinds` can include `phone`, `email`, `url` and `handle`. `start` and `end` are character
  positions in `text`, so you can blank out just the contact details and keep the rest.
- `name.sexual` says why a username reads as sexual ("penis size and age", `the word "horny"`), or null.

Each call counts as one check, like a photo. The WhatBox dating sites' own taught word patterns
(Teach WhatBox AI) stay with each site and are not part of this check.

#### Gawker or fetish intent (niche dating sites)

For niche dating sites (people with dwarfism or disabilities), add `"niche": "dwarfism"` or
`"niche": "disability"` and WhatBox AI also scores how likely the text comes from a "gawker" or fetish
account rather than someone looking to meet people. It is told that simply liking short people, or
being open to dating a disabled person, is fine. Uses the same Azure OpenAI model as the
professional-photo score; without it, `gawker.checked` is false. `gawker.category` is `none`, `gawker`,
`fetish`, `slur` or `couple_third`. The niche check needs `text`.

### Errors

Errors come back as `{"code": "...", "message": "..."}` with a plain-English message.

| Status | Meaning |
|---|---|
| 401 | Missing or wrong key |
| 403 | Your key has been turned off |
| 413 | Photo over 10 MB |
| 415 | Not a photo we can read |
| 400 | Something missing from the request, e.g. a text check with neither `text` nor `name` |
| 429 | Too many checks this minute, photos and texts together (default 120 a minute per key; ask WhatBox for more) |
| 502 | The check is down for a moment. Retry later, or accept the photo and review it by hand |

### Your usage

```
curl "https://<whatbox-ai-address>/v1/usage?month=2026-12" -H "Authorization: Bearer wbai_your_key"
```

Returns checks made (photos and texts), how many were flagged, and the bill estimate for the month (zero for
WhatBox's own apps).

## Billing

- WhatBox's own sites and apps: free. Their usage is still counted so WhatBox can see its Azure costs.
- Outside apps that call WhatBox AI directly: billed per photo at the rate set on their key
  (default 0.5¢). Shown in Platform Admin → WhatBox AI.
- Outside dating sites hosted on the WhatBox platform: the platform checks their photos when
  "Check new photos with WhatBox AI" is on for the site, and the cost appears on that site's own bill
  as "Photo AI checks".

Azure's own cost is about 0.23¢ per photo (Content Safety plus Vision text reading) after the free
allowance, so 0.5¢ covers it with margin.

## Running it

```
npm run dev -w @whatbox/ai          # http://localhost:4100, AI_ENGINE=stub (no Azure, QR codes still found)
npm test -w @whatbox/ai
```

Settings (environment variables):

| Name | Meaning |
|---|---|
| `PG_SERVER_URL`, `PG_SSL`, `AI_DB` | Postgres server; the service creates its own `whatbox_ai` database |
| `AI_ENGINE` | `stub` (local) or `azure` |
| `CONTENT_SAFETY_ENDPOINT`, `CONTENT_SAFETY_KEY` | Azure AI Content Safety |
| `VISION_ENDPOINT`, `VISION_KEY` | Azure AI Vision |
| `AI_ADMIN_KEY` | Lets Platform Admin list callers and make keys |
| `PLATFORM_CALLER_KEY` | The dating platform's own key, registered as the free `whatbox-dating` caller on start |

In Azure, `infra/modules/ai.bicep` creates the two Azure AI accounts and the `whatbox-<env>-ai`
container app, and the deploy workflow puts every key in Key Vault. See `infra/README.md`.

Admin routes (used by Platform Admin, need `AI_ADMIN_KEY`): `GET /v1/admin/callers?month=`,
`POST /v1/admin/callers`, `PATCH /v1/admin/callers/:id`, `POST /v1/admin/callers/:id/key`.
