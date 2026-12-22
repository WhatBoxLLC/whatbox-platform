# WhatBox platform

Multi-site dating platform. AfterH is the first site; HFriends and DateALittle follow.
Each site has its own database and encryption key; nothing is shared between sites.

```
packages/core   rules, services and storage interfaces shared by everything
apps/api        NestJS API on PostgreSQL (control DB + one DB per site)
apps/member     Expo app: iOS, Android and web, plus Owner/Platform Admin at admin.whatboxdating.com
apps/web        Next.js public pages per site (SEO), picked by domain
apps/ai         WhatBox AI: shared photo checks (adult content, contact info) for every site and app
infra           Azure: Bicep, Dockerfiles, scripts (see infra/README.md)
```

## Run locally

Needs Node 22 and PostgreSQL 16.

```
npm ci
export PG_SERVER_URL=postgres://postgres@localhost:5432 DEV_MASTER_KEY=local-dev-key \
  EXPOSE_DEV_CODES=true PHOTO_STORE=local PAYMENTS_STUB=true ALLOW_SELF_SERVE_TIER=true ID_VERIFY_STUB=true
npm run db:migrate && npm run db:seed       # demo data only; never run seed against production
npm run dev:api                             # http://localhost:4000
EXPO_PUBLIC_API_URL=http://localhost:4000 npm run dev:member
npm run dev:web                             # http://localhost:3000
# Optional: WhatBox AI photo checks (stub engine locally; see apps/ai/README.md)
AI_ADMIN_KEY=wbadm_local PLATFORM_CALLER_KEY=wbai_local npm run dev -w @whatbox/ai   # http://localhost:4100
# then start the API with AI_URL=http://localhost:4100 AI_API_KEY=wbai_local AI_ADMIN_KEY=wbadm_local
```

Demo sign-ins: member `alex@example.com`; owner `owner@whatbox.test`; WhatBox platform admin
`admin@whatbox.test`. Codes are shown on screen because `EXPOSE_DEV_CODES=true`.

`npm run build:preview` builds the clickable preview, which runs the same core code in the browser
with no server.

## Signing in

Members sign in with a 6-digit code by email or text, which always works. On top of that:

- **Stay signed in.** A member's own device stays signed in for 90 days after it was last used (the
  apps always; the web unless they untick "Keep me signed in", which ends it after 12 hours or when the
  tab closes). Admins: 30 days after last use. Settings lists each device, with "sign out" per device,
  "sign out all other devices" and "sign out everywhere".
- **Password**, hashed with argon2id (10+ characters). New members choose one on the Join form with their email;
  it's saved once their code is right (`password` on `/v1/auth/verify`). The server doesn't require it: older app
  builds don't send one, and Apple/Google sign-ups and older accounts can add one in Settings. Joining with an
  email that already has a password signs them in and leaves that password alone. 5 wrong tries lock it for 15 minutes (doubling each
  round, at most a day); an emailed code still works and clears the lock.
- **Passkeys** (Face ID, fingerprint, Windows Hello) on the web, verified with `@simplewebauthn/server`.
  A site's passkeys belong to its own domain (afterh.com) and work on app.afterh.com. Local dev: set
  `PASSKEY_RP_ID=localhost`. `PASSKEYS=off` hides them. The iPhone and Android apps don't offer them yet:
  that needs the Apple Team ID and Android signing key published on each domain.
- Adding a password or passkey needs a sign-in or confirmation in the last 30 minutes. Every change
  emails the member a security notice. Passwords and passkeys live in their own `credentials` table,
  never in the member record.

## Tests

```
npm test -w @whatbox/core      # rules, tiers, billing, platform admin, isolation, cleanup
npm test -w @whatbox/api       # PayPal gateway
npm test -w @whatbox/ai        # WhatBox AI: keys, metering, QR and contact detection
npm run smoke -w @whatbox/api  # end to end over HTTP against a running API
```
