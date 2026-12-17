// All environment-specific values come from env vars, so the same build runs on a laptop,
// in Nichesoft's Azure subscription for dev, and in WhatBox's own subscription for production.
export const config = {
  port: Number(process.env.PORT ?? 4000),
  // Server URL without a database name, e.g. postgres://user:pass@host:5432
  pgServer: process.env.PG_SERVER_URL ?? 'postgres://postgres@localhost:5432',
  controlDb: process.env.CONTROL_DB ?? 'whatbox_control',
  pgSsl: process.env.PG_SSL === 'true',
  // Dev only: per-site keys are derived from this. In Azure, set SITE_KEYS_JSON from Key Vault instead.
  devMasterKey: process.env.DEV_MASTER_KEY ?? '',
  siteKeysJson: process.env.SITE_KEYS_JSON ?? '', // {"site_afterh":"<64 hex chars>", ...}
  exposeDevCodes: process.env.EXPOSE_DEV_CODES === 'true',
  rateLimitScale: Number(process.env.RATE_LIMIT_SCALE ?? 1), // dev/test only
  trustProxyHops: Number(process.env.TRUST_PROXY_HOPS ?? 1),
  cleanupMinutes: Number(process.env.CLEANUP_MINUTES ?? 10), // 0 turns the in-process job off
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:8081,http://localhost:3000').split(','),
  notifier: process.env.NOTIFIER ?? 'console', // console | acs (Azure Communication Services)
  acsConnectionString: process.env.ACS_CONNECTION_STRING ?? '',
  acsEmailFromJson: process.env.ACS_EMAIL_FROM_JSON ?? '', // {"site_afterh":"DoNotReply@mail.afterh.com","*":"..."}
  acsSmsFromJson: process.env.ACS_SMS_FROM_JSON ?? '', // {"*":"+18005550100"}
  push: process.env.PUSH ?? 'none', // none | expo
  expoAccessToken: process.env.EXPO_ACCESS_TOKEN === 'none' ? '' : process.env.EXPO_ACCESS_TOKEN ?? '',
  // Passkeys (Face ID / fingerprint sign-in on the web). on | off. Each site's passkeys belong to its own domain.
  passkeys: process.env.PASSKEYS !== 'off',
  passkeyRpId: process.env.PASSKEY_RP_ID ?? '', // dev only: e.g. localhost
  passkeyOrigins: (process.env.PASSKEY_ORIGINS ?? (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:8081,http://localhost:19006')).split(',').filter(Boolean),
  oauthClientsJson: process.env.OAUTH_CLIENTS_JSON ?? '', // per-site Apple / Google client IDs
  // Photos: local (dev disk), azure (Blob, container per site) or inline (prototype data URIs only)
  photoStore: (process.env.PHOTO_STORE ?? 'local') as 'local' | 'azure' | 'inline',
  photoDir: process.env.PHOTO_DIR ?? './.data/photos',
  publicApiUrl: (process.env.PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, ''),
  fileUrlSecret: process.env.FILE_URL_SECRET ?? '',
  azureStorageAccount: process.env.AZURE_STORAGE_ACCOUNT ?? '',
  azureStorageKey: process.env.AZURE_STORAGE_KEY ?? '',
  paypalJson: process.env.PAYPAL_JSON ?? '', // per-site PayPal REST credentials (from Key Vault)
  // ID verification vendors, WhatBox's own accounts (from Key Vault). See idv.ts.
  idVerifyJson: process.env.ID_VERIFY_JSON ?? '',
  idVerifyStub: process.env.ID_VERIFY_STUB === 'true', // dev only: pretend vendor with a /dev/id-check page
  paymentsStub: process.env.PAYMENTS_STUB === 'true', // dev only: pretend processor with a /dev/checkout page
  allowSelfServeTier: process.env.ALLOW_SELF_SERVE_TIER === 'true', // dev only: switch tier without paying
  azureStorageJson: process.env.AZURE_STORAGE_JSON ?? '', // optional storage account per site
  // Announcement email. Azure's email service allows about 100 emails an hour until a support request
  // raises it; announcements use at most hourly - reserve, so sign-in codes always get through.
  mailHourlyLimit: Number(process.env.MAIL_HOURLY_LIMIT ?? 100),
  mailCodeReserve: Number(process.env.MAIL_CODE_RESERVE ?? 30),
  mailPerMinute: Number(process.env.MAIL_PER_MINUTE ?? 20),
  mailTickSeconds: Number(process.env.MAIL_TICK_SECONDS ?? 60), // 0 turns announcement sending off on this instance
  // Shared secret in the Event Grid webhook URL that delivers Azure's delivery reports (bounces).
  mailEventsKey: process.env.MAIL_EVENTS_KEY ?? '',
  // Sign-in risk hints: local IP databases, downloaded by the API itself (see ipintel.ts). on | off
  geoip: (process.env.GEOIP ?? 'on') as 'on' | 'off',
  geoipCountryUrl: process.env.GEOIP_COUNTRY_URL ?? '', // default: DB-IP Country Lite for this month
  geoipAsnUrl: process.env.GEOIP_ASN_URL ?? '', // default: DB-IP ASN Lite for this month
  geoipCity: process.env.GEOIP_CITY !== 'off', // DB-IP City Lite, for the state of a US/Canada sign-in (group vetting hints)
  geoipCityUrl: process.env.GEOIP_CITY_URL ?? '',
  geoipTor: process.env.GEOIP_TOR !== 'false', // Tor Project exit list
  // WhatBox AI photo checks (apps/ai). Unset means photos are reviewed by people only.
  aiUrl: (process.env.AI_URL ?? '').replace(/\/$/, ''),
  aiApiKey: process.env.AI_API_KEY ?? '', // this platform's caller key (wbai_...)
  aiAdminKey: process.env.AI_ADMIN_KEY ?? '', // lets Platform Admin list and add callers
  // "See translation" (Azure AI Translator). Unset: no translation links anywhere.
  // Meta Conversions API access tokens per site (from Key Vault): {"site_afterh":"EAA...","*":"..."}
  metaCapiJson: process.env.META_CAPI_JSON ?? '',
  redditCapiJson: process.env.REDDIT_CAPI_JSON ?? '',
  metaGraphVersion: process.env.META_GRAPH_VERSION ?? 'v26.0',
  translatorKey: process.env.TRANSLATOR_KEY ?? '',
  translatorRegion: process.env.TRANSLATOR_REGION ?? '', // the resource's region, e.g. centralus (not needed for 'global')
  translatorEndpoint: (process.env.TRANSLATOR_ENDPOINT ?? 'https://api.cognitive.microsofttranslator.com').replace(/\/$/, ''),
};

export function dbUrl(dbName: string) {
  const u = new URL(config.pgServer);
  u.pathname = '/' + dbName;
  return u.toString();
}
