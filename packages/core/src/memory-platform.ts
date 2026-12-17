// Builds a fully seeded, in-memory platform. Used by tests and the browser preview.
import { DevKeyProvider, SiteCrypto } from './crypto';
import { MemoryControlRepo, MemorySiteRepo, type ControlSnapshot, type SiteSnapshot } from './memory-repo';
import type { IdVerifier } from './id-check';
import type { Site } from './types';
import type { AiAdmin, Clock, ConversionSender, IdTokenVerifier, Notifier, PasskeyVerifier, PasswordHasher, PaymentGateway, PhotoChecker, PhotoStore, SecurityChange, TextChecker, Translator, RedditConversionSender } from './repo';
import type { LanguageDetector } from './language';
import type { IpIntel } from './network-risk';
import { DEMO_MEMBER_EMAIL, seedAdmins, seedSite, seedSites } from './seed';
import { Platform } from './services';
import { LocalEventHub } from './events';
import { seedDemoAnalytics, seedDemoRisk } from './demo-analytics';

export interface MemoryPlatformSnapshot { v: 1; control: ControlSnapshot; sites: Record<string, SiteSnapshot> }

export interface MemoryPlatform {
  platform: Platform;
  control: MemoryControlRepo;
  sites: Map<string, MemorySiteRepo>;
  snapshot(): MemoryPlatformSnapshot;
  sentCodes: { site: string; channel: string; target: string; code: string }[];
  sentNotices: { site: string; email: string; displayName: string }[];
  sentFeedbackReplies: { site: string; email: string; reply: string; url: string }[];
  sentSecurity: { site: string; email: string; change: SecurityChange }[];
}

export async function createMemoryPlatform(opts: {
  snapshot?: MemoryPlatformSnapshot | null;
  onChange?: () => void;
  clock?: Clock;
  exposeDevCodes?: boolean;
  masterKey?: string;
  rateLimitScale?: number;
  allowSelfServeTier?: boolean; // default true: the in-memory platform is the preview
  payments?: Partial<Record<string, PaymentGateway>>;
  idVerifiers?: Partial<Record<string, IdVerifier>>; // tests only
  idTokens?: IdTokenVerifier;
  demoAnalytics?: boolean; // placeholder dashboard history (the preview turns it on)
  ipIntel?: IpIntel; // tests only: stands in for the API's local IP database
  passkeys?: PasskeyVerifier; // tests only: the preview has no passkeys
  passwords?: PasswordHasher;
  photos?: PhotoStore; // tests only; the preview keeps data URIs
  canText?: (site: Site) => boolean; // tests only: whether a text-message number is set (the preview says yes)
  photoChecker?: PhotoChecker;
  textChecker?: TextChecker; // tests only: stands in for the WhatBox AI text check
  translator?: Translator; // "See translation": tests pass a fake; the preview uses previewTranslator
  redditConversions?: RedditConversionSender; // tests: stands in for the Reddit Conversions API
  conversions?: ConversionSender; // tests and the preview: stands in for the Meta Conversions API
  languageDetector?: LanguageDetector;
  aiAdmin?: AiAdmin;
  publicApiUrl?: string; // tests only: links back to the API (calendar files)
} = {}): Promise<MemoryPlatform> {
  const keys = new DevKeyProvider(opts.masterKey ?? 'preview-master-key');
  const now = opts.clock?.now() ?? new Date();
  const sentCodes: MemoryPlatform['sentCodes'] = [];
  const sentNotices: MemoryPlatform['sentNotices'] = [];
  const sentFeedbackReplies: MemoryPlatform['sentFeedbackReplies'] = [];
  const sentSecurity: MemoryPlatform['sentSecurity'] = [];
  let control: MemoryControlRepo;
  const sites = new Map<string, MemorySiteRepo>();

  if (opts.snapshot?.v === 1) {
    control = new MemoryControlRepo(opts.snapshot.control);
    for (const [id, snap] of Object.entries(opts.snapshot.sites)) sites.set(id, new MemorySiteRepo(snap));
  } else {
    control = new MemoryControlRepo({ sites: seedSites(now), admins: seedAdmins(), sessions: [] });
    for (const site of control.sites) {
      const crypto = new SiteCrypto(keys, site.id);
      const seed = seedSite(site, now, {
        demoMemberHash: { emailHash: await crypto.lookupHash(DEMO_MEMBER_EMAIL), emailEnc: await crypto.encrypt(DEMO_MEMBER_EMAIL) },
      });
      const repo = new MemorySiteRepo(seed);
      if (opts.demoAnalytics) {
        await seedDemoAnalytics(repo, site, now, seed.members.map((m) => m.id)); await repo.cleanup(now.toISOString());
        if (site.slug === 'afterh') await seedDemoRisk(repo, now, seed.members.find((m) => m.profileComplete && m.displayName && m.gender === 'man' && m.country)?.id);
      }
      sites.set(site.id, repo);
    }
  }

  const notifier: Notifier = {
    async sendCode({ site, channel, target, code }) { sentCodes.push({ site: site.slug, channel, target, code }); },
    async sendSafetyNotice({ site, email, displayName }) { sentNotices.push({ site: site.slug, email, displayName }); },
    async sendSecurityNotice({ site, email, change }) { sentSecurity.push({ site: site.slug, email, change }); },
    async sendFeedbackReply({ site, email, reply, url }) { sentFeedbackReplies.push({ site: site.slug, email, reply, url }); },
    ...(opts.canText ? { canText: opts.canText } : {}),
  };

  const platform = new Platform({
    control,
    siteRepo: (id) => {
      let r = sites.get(id);
      if (!r) { r = new MemorySiteRepo(); sites.set(id, r); }
      return r;
    },
    keys, notifier, clock: opts.clock, exposeDevCodes: opts.exposeDevCodes ?? true, onChange: opts.onChange, rateLimitScale: opts.rateLimitScale, idTokens: opts.idTokens, events: new LocalEventHub(),
    allowSelfServeTier: opts.allowSelfServeTier ?? true, payments: opts.payments, idVerifiers: opts.idVerifiers, ipIntel: opts.ipIntel,
    passkeys: opts.passkeys, passwords: opts.passwords,
    photos: opts.photos, photoChecker: opts.photoChecker, textChecker: opts.textChecker, aiAdmin: opts.aiAdmin, publicApiUrl: opts.publicApiUrl,
    translator: opts.translator, languageDetector: opts.languageDetector, conversions: opts.conversions, redditConversions: opts.redditConversions,
  });

  return {
    platform, control, sites, sentCodes, sentNotices, sentFeedbackReplies, sentSecurity,
    snapshot: () => ({
      v: 1, control: control.snapshot(),
      sites: Object.fromEntries([...sites.entries()].map(([k, v]) => [k, v.snapshot()])),
    }),
  };
}
