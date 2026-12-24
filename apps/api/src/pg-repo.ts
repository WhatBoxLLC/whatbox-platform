// PostgreSQL implementations of the core repositories.
// PgControlRepo talks to the shared control database; each PgSiteRepo talks to one site's own database.
import type { DemographicRow, DemographicsWho, PlaceCountRaw } from '@whatbox/core';
import type { Feedback } from '@whatbox/core';
import type { CachedTranslation, OwnerAccount, AiLesson, SharedPattern,
  CodeSend, CodeSendPatch, Campaign, MailKind, MailLogEntry, MailSend, MailSendStatus, MemberStatus, ListMembersOpts,
  AdminChallenge, AdminSession, AdminUser, Block, MemberCredential, EventRsvp, SiteEvent, NewsPost, Group, GroupMembership, GroupPost, ContactOptIn, ContentPage, ControlRepo, Favorite, Like, Pass, Member, MemberQuery, MemberSession,
  Message, ModerationItem, Photo, PhotoReveal, PrivateAccess, PushToken, Report, ReviewStatus, Site, SiteKpiRaw, KpiDetailRaw, KpiMetric, SiteRepo, Subscription, TrafficHit, UsageKind, AuditEntry, VerificationChallenge, View,
} from '@whatbox/core';
import type { Pool } from 'pg';
import { addDays, CODE_SENDS_KEEP_DAYS, NETWORK_KEEP_DAYS, REPORT_TIME_ZONE, reportDayStart, sameFingerprint } from '@whatbox/core';

const docs = <T>(rows: { doc: T }[]) => rows.map((r) => r.doc);
const sessionRow = (r: any): MemberSession => ({ ...(r.doc ?? {}), token: r.token, memberId: r.member_id, expiresAt: new Date(r.expires_at).toISOString() });

/** Imported, active, and hasn't signed in on the new site since the import. */
const NOT_BACK = "status='active' AND doc ? 'imported' AND last_active_at <= (doc->'imported'->>'at')::timestamptz AND coalesce(doc->>'keepImported', '') <> 'true'";

export class PgControlRepo implements ControlRepo {
  constructor(private db: Pool) {}
  async listSites() { return docs<Site>((await this.db.query('SELECT doc FROM sites ORDER BY slug')).rows); }
  async getSite(id: string) { return (await this.db.query('SELECT doc FROM sites WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async findSite(h: string) {
    const host = h.toLowerCase().replace(/^www\./, '').split(':')[0];
    const r = await this.db.query('SELECT doc FROM sites WHERE slug=$1 OR $1 = ANY(domains) LIMIT 1', [host]);
    return r.rows[0]?.doc ?? null;
  }
  async saveSite(site: Site) {
    await this.db.query(
      `INSERT INTO sites (id, slug, domains, db_name, key_ref, doc) VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO UPDATE SET slug=$2, domains=$3, doc=$6, updated_at=now()`,
      [site.id, site.slug, site.domains, siteDbName(site.slug), 'site-key-' + site.slug, site],
    );
  }
  async listAdmins() { return docs<AdminUser>((await this.db.query('SELECT doc FROM admins ORDER BY email')).rows); }
  async saveAdmin(a: AdminUser) {
    await this.db.query('INSERT INTO admins (id, email, doc) VALUES ($1,$2,$3) ON CONFLICT (id) DO UPDATE SET email=$2, doc=$3', [a.id, a.email, a]);
  }
  async deleteAdmin(id: string) { await this.db.query('DELETE FROM admins WHERE id=$1', [id]); }
  async listAccounts() { return docs<OwnerAccount>((await this.db.query("SELECT doc FROM owner_accounts ORDER BY doc->>'name'")).rows); }
  async getAccount(id: string) { return (await this.db.query('SELECT doc FROM owner_accounts WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async saveAccount(a: OwnerAccount) {
    await this.db.query('INSERT INTO owner_accounts (id, doc) VALUES ($1,$2) ON CONFLICT (id) DO UPDATE SET doc=EXCLUDED.doc', [a.id, a]);
  }
  async deleteAccount(id: string) { await this.db.query('DELETE FROM owner_accounts WHERE id=$1', [id]); }
  async listSharedPatterns() { return docs<SharedPattern>((await this.db.query("SELECT doc FROM shared_ai_patterns ORDER BY doc->>'createdAt' DESC")).rows); }
  async saveSharedPattern(p: SharedPattern) {
    await this.db.query('INSERT INTO shared_ai_patterns (id, doc) VALUES ($1,$2) ON CONFLICT (id) DO UPDATE SET doc=EXCLUDED.doc', [p.id, p]);
  }
  async deleteSharedPattern(id: string) { await this.db.query('DELETE FROM shared_ai_patterns WHERE id=$1', [id]); }
  async getAdmin(id: string) { return (await this.db.query('SELECT doc FROM admins WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async getAdminByEmail(email: string) {
    return (await this.db.query('SELECT doc FROM admins WHERE lower(email)=lower($1)', [email])).rows[0]?.doc ?? null;
  }
  async saveAdminSession(s: AdminSession) {
    await this.db.query(
      `INSERT INTO admin_sessions (token, admin_id, expires_at, created_at, last_used_at) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (token) DO UPDATE SET expires_at=$3, last_used_at=$5`,
      [s.token, s.adminId, s.expiresAt, s.createdAt ?? null, s.lastUsedAt ?? null],
    );
  }
  async getAdminSession(token: string): Promise<AdminSession | null> {
    const r = (await this.db.query('SELECT token, admin_id, expires_at, created_at, last_used_at FROM admin_sessions WHERE token=$1', [token])).rows[0];
    return r ? {
      token: r.token, adminId: r.admin_id, expiresAt: new Date(r.expires_at).toISOString(),
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : undefined, lastUsedAt: r.last_used_at ? new Date(r.last_used_at).toISOString() : undefined,
    } : null;
  }
  async deleteAdminSession(token: string) { await this.db.query('DELETE FROM admin_sessions WHERE token=$1', [token]); }
  async deleteAdminSessionsOf(adminId: string) { await this.db.query('DELETE FROM admin_sessions WHERE admin_id=$1', [adminId]); }
  async saveAdminChallenge(c: AdminChallenge) {
    await this.db.query(
      `INSERT INTO admin_challenges (id, admin_id, code_hash, expires_at, attempts) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (id) DO UPDATE SET attempts=$5`,
      [c.id, c.adminId, c.codeHash, c.expiresAt, c.attempts],
    );
  }
  async getAdminChallenge(id: string): Promise<AdminChallenge | null> {
    const r = (await this.db.query('SELECT * FROM admin_challenges WHERE id=$1', [id])).rows[0];
    return r ? { id: r.id, adminId: r.admin_id, codeHash: r.code_hash, expiresAt: new Date(r.expires_at).toISOString(), attempts: r.attempts } : null;
  }
  async deleteAdminChallenge(id: string) { await this.db.query('DELETE FROM admin_challenges WHERE id=$1', [id]); }
  async hit(key: string, windowSeconds: number, nowIso: string) {
    const win = Math.floor(Date.parse(nowIso) / 1000 / windowSeconds);
    const r = await this.db.query(
      `INSERT INTO rate_limits (key, win, n) VALUES ($1,$2,1) ON CONFLICT (key, win) DO UPDATE SET n = rate_limits.n + 1 RETURNING n`,
      [key, win],
    );
    return r.rows[0].n as number;
  }
  async audit(e: AuditEntry) {
    await this.db.query(
      'INSERT INTO audit_log (id, at, actor_id, actor_email, site_id, action, target, detail) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [e.id, e.at, e.actorId, e.actorEmail, e.siteId ?? null, e.action, e.target ?? null, e.detail ?? null],
    );
  }
  async listAudit(o: { siteIds?: string[]; limit: number }) {
    const r = o.siteIds
      ? await this.db.query('SELECT * FROM audit_log WHERE site_id = ANY($1) ORDER BY at DESC LIMIT $2', [o.siteIds, o.limit])
      : await this.db.query('SELECT * FROM audit_log ORDER BY at DESC LIMIT $1', [o.limit]);
    return r.rows.map((x: any): AuditEntry => ({
      id: x.id, at: new Date(x.at).toISOString(), actorId: x.actor_id, actorEmail: x.actor_email,
      siteId: x.site_id ?? undefined, action: x.action, target: x.target ?? undefined, detail: x.detail ?? undefined,
    }));
  }
  async cleanup(now: string) {
    await this.db.query('DELETE FROM admin_sessions WHERE expires_at < $1', [now]);
    await this.db.query('DELETE FROM admin_challenges WHERE expires_at < $1', [now]);
    await this.db.query("DELETE FROM rate_limits WHERE at < $1::timestamptz - interval '2 days'", [now]);
    await this.db.query("DELETE FROM mail_log WHERE at < $1::timestamptz - interval '30 days'", [now]);
  }
  async recordUsage(siteId: string, kind: UsageKind, qty: number, at: string) {
    await this.db.query('INSERT INTO usage_events (site_id, kind, qty, at) VALUES ($1,$2,$3,$4)', [siteId, kind, qty, at]);
  }
  async logMail(e: MailLogEntry) {
    await this.db.query('INSERT INTO mail_log (site_id, kind, message_id, at) VALUES ($1,$2,$3,$4)', [e.siteId, e.kind, e.messageId ?? null, e.at]);
  }
  async countMailSince(since: string) {
    return Number((await this.db.query('SELECT count(*)::int AS n FROM mail_log WHERE at >= $1', [since])).rows[0].n);
  }
  async findMailMessage(id: string) {
    const r = (await this.db.query('SELECT site_id, kind FROM mail_log WHERE message_id=$1 LIMIT 1', [id])).rows[0];
    return r ? { siteId: r.site_id as string, kind: r.kind as MailKind } : null;
  }
  async usageSummary(since: string, until?: string) {
    const r = await this.db.query(
      'SELECT site_id, kind, SUM(qty)::int AS qty FROM usage_events WHERE at >= $1 AND ($2::timestamptz IS NULL OR at < $2) GROUP BY site_id, kind ORDER BY site_id, kind',
      [since, until ?? null],
    );
    return r.rows.map((x: any) => ({ siteId: x.site_id, kind: x.kind as UsageKind, qty: x.qty as number }));
  }
}

export function siteDbName(slug: string) {
  return 'whatbox_site_' + slug.replace(/[^a-z0-9_]/g, '_');
}

export class PgSiteRepo implements SiteRepo {
  constructor(private db: Pool) {}

  // ---- members
  async getMember(id: string) { return (await this.db.query('SELECT doc FROM members WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async getMembers(ids: string[]) {
    if (!ids.length) return [];
    return docs<Member>((await this.db.query('SELECT doc FROM members WHERE id = ANY($1)', [ids])).rows);
  }
  async findMemberByHash(kind: 'email' | 'phone' | 'identity', hash: string) {
    if (kind === 'identity') return (await this.db.query('SELECT doc FROM members WHERE $1 = ANY(identity_hashes)', [hash])).rows[0]?.doc ?? null;
    const col = kind === 'email' ? 'email_hash' : 'phone_hash';
    return (await this.db.query(`SELECT doc FROM members WHERE ${col}=$1`, [hash])).rows[0]?.doc ?? null;
  }
  // Rows that point at the member cascade (photos, likes, messages, sessions...). Reports and
  // moderation items keep the id only inside text/json, so they are removed explicitly.
  async deleteMember(id: string) {
    const c = await this.db.connect();
    try {
      await c.query('BEGIN');
      await c.query('DELETE FROM reports WHERE reporter_id=$1 OR target_id=$1', [id]);
      await c.query(`DELETE FROM moderation WHERE doc->>'memberId'=$1`, [id]);
      // lessons keep the words and the note, not the erased member's example
      await c.query(`UPDATE ai_lessons SET doc = doc - 'memberId' - 'photoId' - 'messageId' - 'example' WHERE doc->>'memberId'=$1`, [id]);
      await c.query('DELETE FROM members WHERE id=$1', [id]);
      await c.query('COMMIT');
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    } finally {
      c.release();
    }
  }
  async saveMember(m: Member) {
    await this.db.query(
      `INSERT INTO members (id,status,profile_complete,display_name,gender,birth_year,lat,lng,city,premium,email_hash,phone_hash,created_at,last_active_at,doc,identity_hashes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       ON CONFLICT (id) DO UPDATE SET status=$2,profile_complete=$3,display_name=$4,gender=$5,birth_year=$6,lat=$7,lng=$8,city=$9,
         premium=$10,email_hash=$11,phone_hash=$12,created_at=$13,last_active_at=$14,doc=$15,identity_hashes=$16`,
      [m.id, m.status, m.profileComplete, m.displayName, m.gender, m.birthYear, m.lat, m.lng, m.city, m.tier === 'paid' || m.tier === 'vip',
        m.emailHash ?? null, m.phoneHash ?? null, m.createdAt, m.lastActiveAt, m, m.identityHashes ?? []],
    );
  }
  async queryMembers(q: MemberQuery) {
    const where = [`status='active'`, `NOT (id = ANY($1))`];
    const args: unknown[] = [q.excludeIds];
    const add = (sql: string, v: unknown) => { args.push(v); where.push(sql.replace('?', '$' + args.length)); };
    if (q.onlyComplete) where.push('profile_complete');
    if (q.genders?.length) add('gender = ANY(?)', q.genders);
    if (q.birthYearMin != null) add('birth_year >= ?', q.birthYearMin);
    if (q.birthYearMax != null) add('birth_year <= ?', q.birthYearMax);
    if (q.activeSince) add('last_active_at >= ?', q.activeSince);
    if (q.bbox) {
      add('lat >= ?', q.bbox.minLat); add('lat <= ?', q.bbox.maxLat);
      add('lng >= ?', q.bbox.minLng); add('lng <= ?', q.bbox.maxLng);
    }
    const sql = `SELECT doc FROM members WHERE ${where.join(' AND ')} ORDER BY last_active_at DESC LIMIT 2000`;
    return docs<Member>((await this.db.query(sql, args)).rows);
  }
  async listAllMembers(limit: number, offset: number, search?: string, status?: MemberStatus, opts: ListMembersOpts = {}) {
    const args: unknown[] = [limit, offset];
    const conds: string[] = opts.notBack ? [NOT_BACK] : [];
    if (opts.watched) conds.push(`doc ? 'watch'`);
    if (opts.noAbout) {
      const na = opts.noAbout;
      if (!na.includeImported) conds.push("NOT doc ? 'imported'");
      conds.push("coalesce(doc->>'keepNoAbout', '') <> 'true'", "btrim(coalesce(doc->>'about', '')) = ''");
      args.push(na.joinedBefore); conds.push(`created_at < $${args.length}::timestamptz`);
      args.push(na.quietSince); conds.push(`last_active_at < $${args.length}::timestamptz`);
      if (na.joinedFrom) { args.push(na.joinedFrom); conds.push(`created_at >= $${args.length}::timestamptz`); }
    }
    if (search) { args.push('%' + search.toLowerCase() + '%'); conds.push(`(lower(display_name) LIKE $${args.length} OR lower(city) LIKE $${args.length})`); }
    if (status) { args.push(status); conds.push(`status = $${args.length}`); }
    const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
    const rows = (await this.db.query(`SELECT doc, count(*) OVER() AS total FROM members ${where} ORDER BY ${opts.watched ? `doc->'watch'->>'at' DESC` : 'created_at DESC'} LIMIT $1 OFFSET $2`, args)).rows;
    return { total: Number(rows[0]?.total ?? 0), rows: rows.map((r) => r.doc as Member) };
  }

  async countWatched() {
    return Number((await this.db.query(`SELECT count(*) AS n FROM members WHERE doc ? 'watch'`)).rows[0]?.n ?? 0);
  }

  async importedComeback() {
    const r = (await this.db.query(
      `SELECT count(*) FILTER (WHERE ${NOT_BACK}) AS waiting,
              count(*) FILTER (WHERE last_active_at > (doc->'imported'->>'at')::timestamptz) AS back,
              count(*) FILTER (WHERE status='deleted' AND doc->>'deletedReason'='inactive') AS removed
       FROM members WHERE doc ? 'imported'`)).rows[0];
    return { waiting: Number(r.waiting), cameBack: Number(r.back), removed: Number(r.removed) };
  }
  async listDeletedBefore(before: string) {
    const r = await this.db.query(`SELECT id FROM members WHERE status='deleted' AND (doc->>'deletedAt') < $1`, [before]);
    return r.rows.map((x: any) => x.id as string);
  }
  async deleteSessionsOf(memberId: string) { await this.db.query('DELETE FROM sessions WHERE member_id=$1', [memberId]); }

  // ---- announcement emails
  async saveCampaign(c: Campaign) {
    await this.db.query('INSERT INTO campaigns (id, created_at, doc) VALUES ($1,$2,$3) ON CONFLICT (id) DO UPDATE SET doc=$3', [c.id, c.createdAt, c]);
  }
  async getCampaign(id: string) { return (await this.db.query('SELECT doc FROM campaigns WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async listCampaigns() { return docs<Campaign>((await this.db.query('SELECT doc FROM campaigns ORDER BY created_at DESC')).rows); }
  async addMailSends(rows: MailSend[]) {
    let n = 0;
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500);
      const r = await this.db.query(
        `INSERT INTO mail_sends (campaign_id, member_id, status, attempts, next_at)
         SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::int[], $5::timestamptz[]) ON CONFLICT DO NOTHING`,
        [chunk.map((x) => x.campaignId), chunk.map((x) => x.memberId), chunk.map((x) => x.status), chunk.map((x) => x.attempts), chunk.map((x) => x.nextAt)],
      );
      n += r.rowCount ?? 0;
    }
    return n;
  }
  async dueMailSends(campaignId: string, now: string, limit: number) {
    const r = await this.db.query(
      `SELECT * FROM mail_sends WHERE campaign_id=$1 AND status IN ('waiting','retry') AND next_at <= $2 ORDER BY next_at LIMIT $3`, [campaignId, now, limit]);
    return r.rows.map(sendRow);
  }
  async saveMailSend(x: MailSend) {
    await this.db.query(
      `UPDATE mail_sends SET status=$3, attempts=$4, next_at=$5, message_id=$6, sent_at=$7, detail=$8 WHERE campaign_id=$1 AND member_id=$2`,
      [x.campaignId, x.memberId, x.status, x.attempts, x.nextAt, x.messageId ?? null, x.sentAt ?? null, x.detail ?? null]);
  }
  async findMailSend(messageId: string) {
    const r = (await this.db.query('SELECT * FROM mail_sends WHERE message_id=$1 LIMIT 1', [messageId])).rows[0];
    return r ? sendRow(r) : null;
  }
  async mailCounts(campaignId: string) {
    const r = await this.db.query('SELECT status, count(*)::int AS n FROM mail_sends WHERE campaign_id=$1 GROUP BY status', [campaignId]);
    return Object.fromEntries(r.rows.map((x: any) => [x.status, x.n])) as Partial<Record<MailSendStatus, number>>;
  }

  // ---- photos
  async listPhotos(memberId: string) { return docs<Photo>((await this.db.query('SELECT doc FROM photos WHERE member_id=$1 ORDER BY sort', [memberId])).rows); }
  async listPhotosFor(ids: string[]) {
    if (!ids.length) return [];
    return docs<Photo>((await this.db.query('SELECT doc FROM photos WHERE member_id = ANY($1) ORDER BY sort', [ids])).rows);
  }
  async getPhoto(id: string) { return (await this.db.query('SELECT doc FROM photos WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async savePhoto(p: Photo) {
    await this.db.query(
      `INSERT INTO photos (id, member_id, kind, rating, status, sort, doc) VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO UPDATE SET kind=$3, rating=$4, status=$5, sort=$6, doc=$7`,
      [p.id, p.memberId, p.kind, p.rating, p.status, p.sort, p],
    );
  }
  async deletePhoto(id: string) { await this.db.query('DELETE FROM photos WHERE id=$1', [id]); }
  async findPhotosByFingerprint(fp: string) {
    // candidates sharing a quarter of the hash (indexed); the caller keeps the close ones
    const q = [0, 1, 2, 3].map((i) => fp.slice(i * 4, i * 4 + 4));
    return (await this.db.query(
      `SELECT doc FROM photos WHERE doc->>'fingerprint' IS NOT NULL AND (substr(doc->>'fingerprint', 1, 4) = $1 OR substr(doc->>'fingerprint', 5, 4) = $2
         OR substr(doc->>'fingerprint', 9, 4) = $3 OR substr(doc->>'fingerprint', 13, 4) = $4) LIMIT 200`, q)).rows
      .map((r) => r.doc as Photo).filter((p) => sameFingerprint(p.fingerprint, fp));
  }

  // ---- private access
  private access = (r: any): PrivateAccess => ({ ownerId: r.owner_id, viewerId: r.viewer_id, status: r.status, updatedAt: iso(r.updated_at) });
  async getAccess(o: string, v: string) {
    const r = (await this.db.query('SELECT * FROM private_access WHERE owner_id=$1 AND viewer_id=$2', [o, v])).rows[0];
    return r ? this.access(r) : null;
  }
  async saveAccess(a: PrivateAccess) {
    await this.db.query(
      `INSERT INTO private_access (owner_id, viewer_id, status, updated_at) VALUES ($1,$2,$3,$4)
       ON CONFLICT (owner_id, viewer_id) DO UPDATE SET status=$3, updated_at=$4`, [a.ownerId, a.viewerId, a.status, a.updatedAt]);
  }
  async listAccessForOwner(o: string) { return (await this.db.query('SELECT * FROM private_access WHERE owner_id=$1', [o])).rows.map(this.access); }
  async listAccessForViewer(v: string) { return (await this.db.query('SELECT * FROM private_access WHERE viewer_id=$1', [v])).rows.map(this.access); }
  async saveReveal(r: PhotoReveal) {
    await this.db.query('INSERT INTO photo_reveals (id, viewer_id, owner_id, at, doc) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING',
      [r.id, r.viewerId, r.ownerId, r.at, r]);
  }
  async listReveals(memberId: string, limit: number) {
    return docs<PhotoReveal>((await this.db.query('SELECT doc FROM photo_reveals WHERE viewer_id=$1 OR owner_id=$1 ORDER BY at DESC LIMIT $2', [memberId, limit])).rows);
  }

  // ---- likes, views, blocks
  async addLike(l: Like) {
    await this.db.query(
      `INSERT INTO likes (from_id,to_id,at,vip) VALUES ($1,$2,$3,$4)
       ON CONFLICT (from_id,to_id) DO UPDATE SET vip = likes.vip OR EXCLUDED.vip,
         at = CASE WHEN EXCLUDED.vip AND NOT likes.vip THEN EXCLUDED.at ELSE likes.at END`,
      [l.fromId, l.toId, l.at, !!l.vip],
    );
  }
  async savePushToken(t: PushToken) {
    await this.db.query(
      'INSERT INTO push_tokens (token, member_id, platform, at) VALUES ($1,$2,$3,$4) ON CONFLICT (token) DO UPDATE SET member_id=$2, platform=$3, at=$4',
      [t.token, t.memberId, t.platform, t.at],
    );
  }
  async listPushTokens(id: string) {
    return (await this.db.query('SELECT * FROM push_tokens WHERE member_id=$1', [id])).rows
      .map((r: any): PushToken => ({ token: r.token, memberId: r.member_id, platform: r.platform, at: iso(r.at) }));
  }
  async saveSubscription(x: Subscription) {
    await this.db.query(
      `INSERT INTO subscriptions (id, member_id, provider, provider_ref, tier, status, period_end, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (id) DO UPDATE SET provider_ref=$4, status=$6, period_end=$7, updated_at=$9`,
      [x.id, x.memberId, x.provider, x.providerRef, x.tier, x.status, x.currentPeriodEnd ?? null, x.createdAt, x.updatedAt],
    );
  }
  async getSubscription(id: string) {
    const r = (await this.db.query('SELECT * FROM subscriptions WHERE id=$1', [id])).rows[0];
    return r ? subRow(r) : null;
  }
  async findSubscriptionByRef(provider: string, ref: string) {
    if (!ref) return null;
    const r = (await this.db.query('SELECT * FROM subscriptions WHERE provider=$1 AND provider_ref=$2 LIMIT 1', [provider, ref])).rows[0];
    return r ? subRow(r) : null;
  }
  async listSubscriptions(memberId: string) {
    return (await this.db.query('SELECT * FROM subscriptions WHERE member_id=$1 ORDER BY created_at', [memberId])).rows.map(subRow);
  }
  // True the first time an event id is seen.
  async cleanup(now: string) {
    await this.db.query('DELETE FROM sessions WHERE expires_at < $1', [now]);
    // Visitor hashes and their salts are only needed for today's counts; daily totals stay.
    await this.db.query("DELETE FROM traffic_salts WHERE day < ($1::timestamptz AT TIME ZONE 'UTC')::date - 2", [now]);
    await this.db.query("DELETE FROM traffic_visitors WHERE day < ($1::timestamptz AT TIME ZONE 'UTC')::date - 2", [now]);
    await this.db.query('DELETE FROM challenges WHERE expires_at < $1', [now]);
    await this.db.query('DELETE FROM code_sends WHERE at < $1::timestamptz - make_interval(days => $2)', [now, CODE_SENDS_KEEP_DAYS]);
    await this.db.query("DELETE FROM subscriptions WHERE status='pending' AND created_at < $1::timestamptz - interval '2 days'", [now]);
    await this.db.query("DELETE FROM webhook_events WHERE at < $1::timestamptz - interval '90 days'", [now]);
    await this.db.query("DELETE FROM translations WHERE at < $1::timestamptz - interval '180 days'", [now]);
    // Sign-in countries are only kept while recent (see NETWORK_KEEP_DAYS); members who stopped signing in lose them.
    await this.db.query(
      `UPDATE members SET doc = doc - 'network' WHERE doc ? 'network' AND GREATEST(doc#>>'{network,countries,0,lastAt}', doc#>>'{network,hosting,lastAt}', doc#>>'{network,torAt}')::timestamptz < $1::timestamptz - make_interval(days => $2)`,
      [now, NETWORK_KEEP_DAYS],
    );
    const r = await this.db.query(
      "UPDATE subscriptions SET status='expired', updated_at=$1 WHERE status='cancelled' AND period_end < $1 RETURNING member_id", [now],
    );
    return { lapsedMemberIds: [...new Set(r.rows.map((x: any) => x.member_id as string))] };
  }
  async claimWebhookEvent(provider: string, eventId: string) {
    const r = await this.db.query('INSERT INTO webhook_events (provider, event_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [provider, eventId]);
    return r.rowCount === 1;
  }
  async deletePushToken(token: string) { await this.db.query('DELETE FROM push_tokens WHERE token=$1', [token]); }
  async setFavorite(f: Favorite, on: boolean) {
    if (on) await this.db.query('INSERT INTO favorites (from_id,to_id,at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [f.fromId, f.toId, f.at]);
    else await this.db.query('DELETE FROM favorites WHERE from_id=$1 AND to_id=$2', [f.fromId, f.toId]);
  }
  async listFavoritesFrom(id: string) {
    return (await this.db.query('SELECT * FROM favorites WHERE from_id=$1 ORDER BY at DESC', [id])).rows
      .map((r: any): Favorite => ({ fromId: r.from_id, toId: r.to_id, at: iso(r.at) }));
  }
  async addPass(p: Pass) {
    await this.db.query('INSERT INTO passes (from_id,to_id,at) VALUES ($1,$2,$3) ON CONFLICT (from_id,to_id) DO UPDATE SET at=EXCLUDED.at', [p.fromId, p.toId, p.at]);
  }
  async listPassesFrom(id: string, since: string) {
    return (await this.db.query('SELECT * FROM passes WHERE from_id=$1 AND at >= $2::timestamptz', [id, since])).rows
      .map((r: any): Pass => ({ fromId: r.from_id, toId: r.to_id, at: iso(r.at) }));
  }
  async removeLike(f: string, t: string) { await this.db.query('DELETE FROM likes WHERE from_id=$1 AND to_id=$2', [f, t]); }
  async listLikesTo(id: string) { return (await this.db.query('SELECT * FROM likes WHERE to_id=$1', [id])).rows.map(like); }
  async listLikesFrom(id: string) { return (await this.db.query('SELECT * FROM likes WHERE from_id=$1', [id])).rows.map(like); }
  async likeNorms(since: string) {
    const r = await this.db.query(
      `SELECT m.gender, count(*)::int AS member_days, percentile_cont(0.95) WITHIN GROUP (ORDER BY d.n) AS p95
         FROM (SELECT from_id, (at AT TIME ZONE 'UTC')::date AS day, count(*) AS n FROM likes WHERE at >= $1::timestamptz GROUP BY 1, 2) d
         JOIN members m ON m.id = d.from_id
        GROUP BY m.gender`, [since]);
    return r.rows.map((x: any) => ({ gender: x.gender as string, memberDays: Number(x.member_days), p95: Number(x.p95) }));
  }
  async recordView(v: View) {
    await this.db.query('INSERT INTO views VALUES ($1,$2,$3) ON CONFLICT (viewer_id, viewed_id) DO UPDATE SET at=$3', [v.viewerId, v.viewedId, v.at]);
  }
  async listViewsOf(id: string) {
    return (await this.db.query('SELECT * FROM views WHERE viewed_id=$1', [id])).rows.map((r) => ({ viewerId: r.viewer_id, viewedId: r.viewed_id, at: iso(r.at) }));
  }
  async addBlock(b: Block) { await this.db.query('INSERT INTO blocks VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [b.blockerId, b.blockedId, b.at]); }
  async removeBlock(a: string, b: string) { await this.db.query('DELETE FROM blocks WHERE blocker_id=$1 AND blocked_id=$2', [a, b]); }
  async listBlocksInvolving(id: string) {
    return (await this.db.query('SELECT * FROM blocks WHERE blocker_id=$1 OR blocked_id=$1', [id])).rows
      .map((r) => ({ blockerId: r.blocker_id, blockedId: r.blocked_id, at: iso(r.at) }));
  }

  // ---- messaging
  async saveMessage(m: Message) {
    await this.db.query(
      `INSERT INTO messages (id, from_id, to_id, at, held, read_at, doc) VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO UPDATE SET at=$4, held=$5, read_at=$6, doc=$7`,
      [m.id, m.fromId, m.toId, m.at, m.held, m.readAt ?? null, m],
    );
  }
  async getMessage(id: string) { return (await this.db.query('SELECT doc FROM messages WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async listMessagesInvolving(id: string) {
    return docs<Message>((await this.db.query('SELECT doc FROM messages WHERE from_id=$1 OR to_id=$1 ORDER BY at', [id])).rows);
  }
  async listMessagesBetween(a: string, b: string) {
    return docs<Message>((await this.db.query(
      'SELECT doc FROM messages WHERE (from_id=$1 AND to_id=$2) OR (from_id=$2 AND to_id=$1) ORDER BY at', [a, b])).rows);
  }
  async listMessagesFromSince(f: string, since: string) {
    return docs<Message>((await this.db.query('SELECT doc FROM messages WHERE from_id=$1 AND at >= $2', [f, since])).rows);
  }
  async markRead(toId: string, fromId: string, at: string) {
    await this.db.query(
      `UPDATE messages SET read_at=$3, doc = jsonb_set(doc, '{readAt}', to_jsonb($4::text))
       WHERE to_id=$1 AND from_id=$2 AND read_at IS NULL AND NOT held AND NOT COALESCE(doc->'deletedBy' ? $1::text, false)`, [toId, fromId, at, at]);
  }
  async markDeleted(memberId: string, otherId: string, at: string) {
    await this.db.query(
      `UPDATE messages SET doc = jsonb_set(doc, '{deletedBy}', COALESCE(doc->'deletedBy', '{}'::jsonb) || jsonb_build_object($1::text, $3::text))
       WHERE ((from_id=$1 AND to_id=$2) OR (from_id=$2 AND to_id=$1 AND NOT held))
         AND NOT COALESCE(doc->'deletedBy' ? $1::text, false)`, [memberId, otherId, at]);
  }
  async addOptIn(o: ContactOptIn) { await this.db.query('INSERT INTO contact_optins VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [o.memberId, o.otherId, o.at]); }
  async removeOptIn(memberId: string, otherId: string) { await this.db.query('DELETE FROM contact_optins WHERE member_id=$1 AND other_id=$2', [memberId, otherId]); }
  async listOptIns(a: string, b: string) {
    return (await this.db.query(
      'SELECT * FROM contact_optins WHERE (member_id=$1 AND other_id=$2) OR (member_id=$2 AND other_id=$1)', [a, b])).rows
      .map((r) => ({ memberId: r.member_id, otherId: r.other_id, at: iso(r.at) }));
  }

  // ---- safety
  async saveReport(r: Report) {
    await this.db.query('INSERT INTO reports VALUES ($1,$2,$3,$4,$5)', [r.id, r.reporterId, r.targetId, r.reason, r.at]);
  }
  async listReportsAbout(t: string) {
    const r = await this.db.query('SELECT id, reporter_id, target_id, reason, at FROM reports WHERE target_id=$1 ORDER BY at DESC LIMIT 100', [t]);
    return r.rows.map((x: any) => ({ id: x.id, reporterId: x.reporter_id, targetId: x.target_id, reason: x.reason, at: new Date(x.at).toISOString() }));
  }
  async countReports(t: string) { return Number((await this.db.query('SELECT count(*) FROM reports WHERE target_id=$1', [t])).rows[0].count); }
  async saveModeration(i: ModerationItem) {
    await this.db.query(
      'INSERT INTO moderation (id, status, created_at, doc) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO UPDATE SET status=$2, doc=$4',
      [i.id, i.status, i.createdAt, i]);
  }
  async getModeration(id: string) { return (await this.db.query('SELECT doc FROM moderation WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async pendingModerationMembers() {
    const r = await this.db.query(`SELECT DISTINCT doc->>'memberId' AS member_id, doc->>'kind' AS kind FROM moderation WHERE status='pending' AND coalesce(doc->>'memberId','') <> ''`);
    return r.rows.map((x: any) => ({ memberId: x.member_id as string, kind: x.kind as string }));
  }
  async listModeration(status: ReviewStatus | 'all', opts: { kind?: string; kinds?: string[]; confidence?: string; limit?: number } = {}) {
    const r = await this.db.query(
      `SELECT doc FROM moderation WHERE ($1::text = 'all' OR status = $1) AND ($2::text IS NULL OR doc->>'kind' = $2)
         AND ($3::text IS NULL OR coalesce(doc->>'confidence', '') = $3) AND ($5::text[] IS NULL OR doc->>'kind' = ANY($5::text[]))
         ORDER BY created_at DESC LIMIT $4`,
      [status, opts.kind ?? null, opts.confidence ?? null, Math.min(Math.max(1, opts.limit ?? 200), 1000), opts.kinds ?? null]);
    return docs<ModerationItem>(r.rows);
  }
  async countPendingByConfidence(kind: string) {
    const r = await this.db.query(`SELECT coalesce(doc->>'confidence', '') c, count(*)::int n FROM moderation WHERE status='pending' AND doc->>'kind'=$1 GROUP BY 1`, [kind]);
    return Object.fromEntries(r.rows.map((x: any) => [x.c as string, x.n as number]));
  }

  // ---- "Missed by WhatBox AI" lessons
  async listLessons() { return docs<AiLesson>((await this.db.query('SELECT doc FROM ai_lessons ORDER BY created_at DESC LIMIT 1000')).rows); }
  async getLesson(id: string) { return (await this.db.query('SELECT doc FROM ai_lessons WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async saveLesson(l: AiLesson) {
    await this.db.query('INSERT INTO ai_lessons (id, created_at, doc) VALUES ($1,$2,$3) ON CONFLICT (id) DO UPDATE SET doc=EXCLUDED.doc', [l.id, l.createdAt, l]);
  }
  async deleteLesson(id: string) { await this.db.query('DELETE FROM ai_lessons WHERE id=$1', [id]); }

  // ---- "See translation" cache (dropped after 180 days by cleanup; translating again then is cheap)
  async getTranslation(id: string) { return (await this.db.query('SELECT doc FROM translations WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async saveTranslation(t: CachedTranslation) {
    await this.db.query('INSERT INTO translations (id, member_id, at, doc) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO UPDATE SET at=EXCLUDED.at, doc=EXCLUDED.doc', [t.id, t.memberId, t.at, t]);
  }

  // ---- member feedback (erased with the member: ON DELETE CASCADE)
  async listFeedback(memberId?: string) {
    const r = memberId
      ? await this.db.query('SELECT doc FROM feedback WHERE member_id=$1 ORDER BY updated_at DESC', [memberId])
      : await this.db.query('SELECT doc FROM feedback ORDER BY updated_at DESC LIMIT 500');
    return docs<Feedback>(r.rows);
  }
  async getFeedback(id: string) { return (await this.db.query('SELECT doc FROM feedback WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async saveFeedback(f: Feedback) {
    await this.db.query('INSERT INTO feedback (id, member_id, updated_at, doc) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO UPDATE SET updated_at=$3, doc=$4',
      [f.id, f.memberId, f.updatedAt, f]);
  }

  // ---- site news
  async listNews() { return docs<NewsPost>((await this.db.query('SELECT doc FROM news ORDER BY created_at DESC')).rows); }
  async getNews(id: string) { return (await this.db.query('SELECT doc FROM news WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async saveNews(p: NewsPost) {
    await this.db.query('INSERT INTO news VALUES ($1,$2,$3) ON CONFLICT (id) DO UPDATE SET doc=$3', [p.id, p.createdAt, p]);
  }
  async deleteNews(id: string) { await this.db.query('DELETE FROM news WHERE id=$1', [id]); }
  // ---- regional groups
  async listGroups() { return docs<Group>((await this.db.query('SELECT doc FROM groups')).rows); }
  async getGroup(id: string) { return (await this.db.query('SELECT doc FROM groups WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async saveGroup(g: Group) { await this.db.query('INSERT INTO groups VALUES ($1,$2) ON CONFLICT (id) DO UPDATE SET doc=$2', [g.id, g]); }
  async deleteGroup(id: string) { await this.db.query('DELETE FROM groups WHERE id=$1', [id]); } // members and posts cascade
  async listGroupMembers(groupId: string) {
    return docs<GroupMembership>((await this.db.query('SELECT doc FROM group_members WHERE group_id=$1', [groupId])).rows);
  }
  async listGroupMembershipsOf(memberId: string) {
    return docs<GroupMembership>((await this.db.query('SELECT doc FROM group_members WHERE member_id=$1', [memberId])).rows);
  }
  async saveGroupMember(m: GroupMembership) {
    await this.db.query('INSERT INTO group_members VALUES ($1,$2,$3) ON CONFLICT (group_id, member_id) DO UPDATE SET doc=$3', [m.groupId, m.memberId, m]);
  }
  async deleteGroupMember(groupId: string, memberId: string) {
    await this.db.query('DELETE FROM group_members WHERE group_id=$1 AND member_id=$2', [groupId, memberId]);
  }
  async listGroupPosts(groupId: string, kind: 'chat' | 'announcement', limit: number) {
    return docs<GroupPost>((await this.db.query('SELECT doc FROM group_posts WHERE group_id=$1 AND kind=$2 ORDER BY at DESC LIMIT $3', [groupId, kind, limit])).rows);
  }
  async listGroupPostsSince(groupId: string, kind: 'chat' | 'announcement', sinceIso: string) {
    return docs<GroupPost>((await this.db.query('SELECT doc FROM group_posts WHERE group_id=$1 AND kind=$2 AND at >= $3', [groupId, kind, sinceIso])).rows);
  }
  async getGroupPost(id: string) { return (await this.db.query('SELECT doc FROM group_posts WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async saveGroupPost(p: GroupPost) {
    await this.db.query('INSERT INTO group_posts VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO UPDATE SET doc=$6', [p.id, p.groupId, p.memberId, p.kind, p.at, p]);
  }

  // ---- events
  async listEvents() { return docs<SiteEvent>((await this.db.query('SELECT doc FROM events ORDER BY starts_at')).rows); }
  async getEvent(id: string) { return (await this.db.query('SELECT doc FROM events WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async saveEvent(e: SiteEvent) {
    await this.db.query('INSERT INTO events VALUES ($1,$2,$3) ON CONFLICT (id) DO UPDATE SET starts_at=$2, doc=$3', [e.id, e.startsAt, e]);
  }
  async deleteEvent(id: string) { await this.db.query('DELETE FROM events WHERE id=$1', [id]); } // RSVPs cascade
  async setRsvp(r: EventRsvp | { eventId: string; memberId: string; status: null }) {
    if (!r.status) { await this.db.query('DELETE FROM event_rsvps WHERE event_id=$1 AND member_id=$2', [r.eventId, r.memberId]); return; }
    await this.db.query(
      'INSERT INTO event_rsvps VALUES ($1,$2,$3,$4) ON CONFLICT (event_id, member_id) DO UPDATE SET status=$3, at=$4',
      [r.eventId, r.memberId, r.status, (r as EventRsvp).at]);
  }
  private rsvp(x: any): EventRsvp { return { eventId: x.event_id, memberId: x.member_id, status: x.status, at: new Date(x.at).toISOString() }; }
  async listRsvpsFor(ids: string[]) {
    if (!ids.length) return [];
    return (await this.db.query('SELECT * FROM event_rsvps WHERE event_id = ANY($1)', [ids])).rows.map((x) => this.rsvp(x));
  }
  async listRsvpsOf(memberId: string) {
    return (await this.db.query('SELECT * FROM event_rsvps WHERE member_id=$1', [memberId])).rows.map((x) => this.rsvp(x));
  }

  // ---- pages
  async listPages() { return docs<ContentPage>((await this.db.query('SELECT doc FROM pages ORDER BY slug')).rows); }
  async getPage(slug: string) { return (await this.db.query('SELECT doc FROM pages WHERE slug=$1', [slug])).rows[0]?.doc ?? null; }
  async savePage(p: ContentPage) { await this.db.query('INSERT INTO pages VALUES ($1,$2) ON CONFLICT (slug) DO UPDATE SET doc=$2', [p.slug, p]); }
  async deletePage(slug: string) { await this.db.query('DELETE FROM pages WHERE slug=$1', [slug]); }

  // ---- auth
  async saveChallenge(c: VerificationChallenge) {
    await this.db.query('INSERT INTO challenges VALUES ($1,$2,$3) ON CONFLICT (id) DO UPDATE SET doc=$3', [c.id, c.expiresAt, c]);
  }
  async getChallenge(id: string) { return (await this.db.query('SELECT doc FROM challenges WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async saveCodeSend(c: CodeSend) {
    await this.db.query(
      'INSERT INTO code_sends (id, target_hash, at, doc) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO UPDATE SET at=$3, doc=$4',
      [c.id, c.targetHash, c.at, c],
    );
  }
  // Merged in the database, so a delivery report and a sign-in at the same moment can't undo each other.
  async updateCodeSend(id: string, patch: CodeSendPatch) {
    await this.db.query('UPDATE code_sends SET doc = doc || $2::jsonb WHERE id=$1', [id, JSON.stringify(patch)]);
  }
  async getCodeSend(id: string) { return (await this.db.query('SELECT doc FROM code_sends WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async findCodeSend(messageId: string) { return (await this.db.query("SELECT doc FROM code_sends WHERE doc->>'messageId'=$1 LIMIT 1", [messageId])).rows[0]?.doc ?? null; }
  async listCodeSends(o: { targetHash?: string; failedOnly?: boolean; limit: number }) {
    return docs<CodeSend>((await this.db.query(
      "SELECT doc FROM code_sends WHERE ($1::text IS NULL OR target_hash=$1) AND (NOT $2::boolean OR doc->>'status'='failed') ORDER BY at DESC LIMIT $3",
      [o.targetHash ?? null, !!o.failedOnly, o.limit],
    )).rows);
  }
  async saveSession(s: MemberSession) {
    const { token, memberId, expiresAt, ...doc } = s;
    await this.db.query(
      'INSERT INTO sessions (token, member_id, expires_at, doc) VALUES ($1,$2,$3,$4) ON CONFLICT (token) DO UPDATE SET expires_at=$3, doc=$4',
      [token, memberId, expiresAt, doc],
    );
  }
  async listSessionsOf(memberId: string): Promise<MemberSession[]> {
    const rows = (await this.db.query('SELECT * FROM sessions WHERE member_id=$1', [memberId])).rows;
    return rows.map(sessionRow);
  }
  async listCredentials(memberId: string) { return docs<MemberCredential>((await this.db.query('SELECT doc FROM credentials WHERE member_id=$1', [memberId])).rows); }
  async getCredential(id: string) { return (await this.db.query('SELECT doc FROM credentials WHERE id=$1', [id])).rows[0]?.doc ?? null; }
  async saveCredential(c: MemberCredential) {
    await this.db.query('INSERT INTO credentials (id, member_id, kind, doc) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO UPDATE SET doc=$4', [c.id, c.memberId, c.kind, c]);
  }
  async deleteCredential(id: string) { await this.db.query('DELETE FROM credentials WHERE id=$1', [id]); }
  async getSession(t: string) {
    const r = (await this.db.query('SELECT * FROM sessions WHERE token=$1', [t])).rows[0];
    return r ? sessionRow(r) : null;
  }
  async deleteSession(t: string) { await this.db.query('DELETE FROM sessions WHERE token=$1', [t]); }

  // ---- dashboard counters
  async markActive(memberId: string, day: string) {
    await this.db.query('INSERT INTO member_days (day, member_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [day, memberId]);
  }
  async bumpDaily(metric: 'sign_ins', day: string, n = 1) {
    await this.db.query('INSERT INTO daily_counts (metric, day, n) VALUES ($1,$2,$3) ON CONFLICT (metric, day) DO UPDATE SET n = daily_counts.n + $3', [metric, day, n]);
  }
  async trafficSalt(day: string, fresh: string) {
    await this.db.query('INSERT INTO traffic_salts (day, salt) VALUES ($1,$2) ON CONFLICT DO NOTHING', [day, fresh]);
    return (await this.db.query('SELECT salt FROM traffic_salts WHERE day=$1', [day])).rows[0].salt as string;
  }
  async recordHit(h: TrafficHit) {
    // One round trip: upsert the visitor, then count a visitor / visit from what that upsert saw.
    await this.db.query(
      `WITH prev AS (SELECT last_at FROM traffic_visitors WHERE day=$1 AND visitor=$2),
       up AS (INSERT INTO traffic_visitors (day, visitor, last_at) VALUES ($1,$2,$3)
              ON CONFLICT (day, visitor) DO UPDATE SET last_at = GREATEST(traffic_visitors.last_at, $3) RETURNING 1),
       flags AS (SELECT (NOT EXISTS (SELECT 1 FROM prev))::int AS new_visitor,
                        (NOT EXISTS (SELECT 1 FROM prev) OR (SELECT last_at FROM prev) < $3::timestamptz - interval '30 minutes')::int AS new_visit
                 FROM up)
       INSERT INTO traffic_daily (day, views, visitors, visits) SELECT $1, 1, new_visitor, new_visit FROM flags
       ON CONFLICT (day) DO UPDATE SET views = traffic_daily.views + 1, visitors = traffic_daily.visitors + EXCLUDED.visitors, visits = traffic_daily.visits + EXCLUDED.visits`,
      [h.day, h.visitor, h.at],
    );
    await this.db.query('INSERT INTO traffic_pages (day, path, views) VALUES ($1,$2,1) ON CONFLICT (day, path) DO UPDATE SET views = traffic_pages.views + 1', [h.day, h.path]);
    await this.db.query('INSERT INTO traffic_referrers (day, host, views) VALUES ($1,$2,1) ON CONFLICT (day, host) DO UPDATE SET views = traffic_referrers.views + 1', [h.day, h.refHost]);
  }
  async noteSignIn(memberId: string, day: string) {
    await this.db.query('INSERT INTO member_sign_ins (day, member_id, n) VALUES ($1,$2,1) ON CONFLICT (day, member_id) DO UPDATE SET n = member_sign_ins.n + 1', [day, memberId]);
  }
  async kpiDetail(metric: KpiMetric, fromDay: string, toDay: string, limit: number): Promise<KpiDetailRaw> {
    const lo = reportDayStart(fromDay), hi = reportDayStart(addDays(toDay, 1));
    const q = async (sql: string, args: unknown[]) => (await this.db.query(sql, args)).rows as any[];
    const iso2 = (v: Date | string) => new Date(v).toISOString();
    const people = async (table: 'member_days' | 'member_sign_ins', nExpr: string) => {
      const [c] = await q(`SELECT count(DISTINCT member_id) AS n FROM ${table} WHERE day BETWEEN $1 AND $2`, [fromDay, toDay]);
      const rows = await q(`SELECT member_id, max(day)::text AS day, sum(${nExpr})::int AS n FROM ${table} WHERE day BETWEEN $1 AND $2
        GROUP BY member_id ORDER BY 3 DESC, 2 DESC, 1 LIMIT $3`, [fromDay, toDay, limit]);
      return { total: Number(c.n), people: rows.map((r) => ({ id: r.member_id, at: r.day + 'T12:00:00.000Z', n: Number(r.n) })) };
    };
    switch (metric) {
      case 'signups': {
        const where = "NOT (doc ? 'imported') AND created_at >= $1 AND created_at < $2";
        const [c] = await q(`SELECT count(*) AS n FROM members WHERE ${where}`, [lo, hi]);
        const rows = await q(`SELECT id, created_at FROM members WHERE ${where} ORDER BY created_at DESC LIMIT $3`, [lo, hi, limit]);
        return { total: Number(c.n), people: rows.map((r) => ({ id: r.id, at: iso2(r.created_at), n: 1 })) };
      }
      case 'active': return people('member_days', '1');
      case 'signIns': return people('member_sign_ins', 'n');
      case 'messages': {
        const where = "id NOT LIKE 'msg\\_imp\\_%' AND at >= $1 AND at < $2";
        const [c] = await q(`SELECT count(*) AS n FROM messages WHERE ${where}`, [lo, hi]);
        const rows = await q(`SELECT from_id, to_id, count(*)::int AS n, sum(held::int)::int AS held,
            sum((jsonb_array_length(COALESCE(doc->'flags', '[]'::jsonb)) > 0)::int)::int AS flagged, max(at) AS last_at
          FROM messages WHERE ${where} GROUP BY 1, 2 ORDER BY 3 DESC, 6 DESC LIMIT $3`, [lo, hi, limit]);
        return { total: Number(c.n), messagePairs: rows.map((r) => ({ fromId: r.from_id, toId: r.to_id, n: r.n, held: r.held, flagged: r.flagged, lastAt: iso2(r.last_at) })) };
      }
      case 'photos': {
        const where = "id NOT LIKE 'ph\\_imp\\_%' AND (doc->>'createdAt')::timestamptz >= $1 AND (doc->>'createdAt')::timestamptz < $2";
        const [c] = await q(`SELECT count(*) AS n FROM photos WHERE ${where}`, [lo, hi]);
        const rows = await q(`SELECT doc FROM photos WHERE ${where} ORDER BY (doc->>'createdAt')::timestamptz DESC LIMIT $3`, [lo, hi, limit]);
        return { total: Number(c.n), photos: docs<Photo>(rows) };
      }
      case 'moderation': {
        const where = "id NOT LIKE 'mod\\_imp\\_%' AND created_at >= $1 AND created_at < $2";
        const [c] = await q(`SELECT count(*) AS n FROM moderation WHERE ${where}`, [lo, hi]);
        const rows = await q(`SELECT doc FROM moderation WHERE ${where} ORDER BY created_at DESC LIMIT $3`, [lo, hi, limit]);
        return { total: Number(c.n), moderation: docs<ModerationItem>(rows) };
      }
      default: {
        const [t] = await q('SELECT COALESCE(sum(views),0)::int AS views, COALESCE(sum(visitors),0)::int AS visitors, COALESCE(sum(visits),0)::int AS visits FROM traffic_daily WHERE day BETWEEN $1 AND $2', [fromDay, toDay]);
        const pages = await q('SELECT path, sum(views)::int AS views FROM traffic_pages WHERE day BETWEEN $1 AND $2 GROUP BY path ORDER BY 2 DESC, 1 LIMIT $3', [fromDay, toDay, limit]);
        const refs = await q('SELECT host, sum(views)::int AS views FROM traffic_referrers WHERE day BETWEEN $1 AND $2 GROUP BY host ORDER BY 2 DESC, 1 LIMIT $3', [fromDay, toDay, limit]);
        return { total: t.views, traffic: { views: t.views, visitors: t.visitors, visits: t.visits, pages: pages.map((r) => ({ path: r.path, views: r.views })), referrers: refs.map((r) => ({ host: r.host, views: r.views })) } };
      }
    }
  }
  async kpis(since: string, topSince: string, nowIso: string): Promise<SiteKpiRaw> {
    const q = async (sql: string, args: unknown[] = [since]) => (await this.db.query(sql, args)).rows;
    const days = (rows: any[]) => rows.map((r) => ({ day: r.day as string, n: Number(r.n) }));
    const D = (col: string) => `to_char((${col} AT TIME ZONE '${REPORT_TIME_ZONE}')::date, 'YYYY-MM-DD')`;
    const NATIVE = "NOT (doc ? 'imported')";
    const SEEN = "(NOT (doc ? 'imported') OR last_active_at > (doc->'imported'->>'at')::timestamptz)";
    const [head] = await q(
      `SELECT (SELECT count(*) FROM members WHERE status <> 'deleted') AS members,
         (SELECT count(*) FROM members WHERE doc ? 'imported') AS imp,
         (SELECT count(*) FROM members WHERE doc ? 'imported' AND last_active_at > (doc->'imported'->>'at')::timestamptz) AS imp_back,
         (SELECT count(*) FROM members WHERE ${SEEN} AND last_active_at >= $1::timestamptz - interval '1 day') AS d1,
         (SELECT count(*) FROM members WHERE ${SEEN} AND last_active_at >= $1::timestamptz - interval '7 days') AS d7,
         (SELECT count(*) FROM members WHERE ${SEEN} AND last_active_at >= $1::timestamptz - interval '30 days') AS d30,
         (SELECT count(*) FROM members WHERE ${SEEN} AND last_active_at >= $2::timestamptz) AS dp,
         (SELECT count(*) FROM moderation WHERE status='pending') AS waiting,
         (SELECT count(*) FROM moderation WHERE status='pending' AND doc->>'kind'='photo') AS waiting_photos`, [nowIso, reportDayStart(topSince)]);
    const since0 = reportDayStart(since);
    return {
      members: Number(head.members),
      signups: days(await q(`SELECT ${D('created_at')} AS day, count(*) AS n FROM members WHERE ${NATIVE} AND created_at >= $1 GROUP BY 1 ORDER BY 1`, [since0])),
      signupsCompleted: days(await q(`SELECT ${D('created_at')} AS day, count(*) AS n FROM members WHERE ${NATIVE} AND profile_complete AND created_at >= $1 GROUP BY 1 ORDER BY 1`, [since0])),
      imported: {
        total: Number(head.imp), returned: Number(head.imp_back),
        days: days(await q(`SELECT ${D("(doc->'imported'->>'at')::timestamptz")} AS day, count(*) AS n FROM members WHERE doc ? 'imported' GROUP BY 1 ORDER BY 1`, [])),
      },
      active: { day: Number(head.d1), week: Number(head.d7), month: Number(head.d30), period: Number(head.dp) },
      activeDaily: days(await q(`SELECT to_char(day, 'YYYY-MM-DD') AS day, count(*) AS n FROM member_days WHERE day >= $1 GROUP BY 1 ORDER BY 1`)),
      signIns: days(await q(`SELECT to_char(day, 'YYYY-MM-DD') AS day, n FROM daily_counts WHERE metric='sign_ins' AND day >= $1 ORDER BY 1`)),
      messages: days(await q(`SELECT ${D('at')} AS day, count(*) AS n FROM messages WHERE id NOT LIKE 'msg\\_imp\\_%' AND at >= $1 GROUP BY 1 ORDER BY 1`, [since0])),
      photos: days(await q(`SELECT ${D("(doc->>'createdAt')::timestamptz")} AS day, count(*) AS n FROM photos WHERE id NOT LIKE 'ph\\_imp\\_%' AND (doc->>'createdAt')::timestamptz >= $1 GROUP BY 1 ORDER BY 1`, [since0])),
      moderationAdded: days(await q(`SELECT ${D('created_at')} AS day, count(*) AS n FROM moderation WHERE id NOT LIKE 'mod\\_imp\\_%' AND created_at >= $1 GROUP BY 1 ORDER BY 1`, [since0])),
      moderationWaiting: Number(head.waiting),
      moderationWaitingPhotos: Number(head.waiting_photos),
      traffic: (await q(`SELECT to_char(day, 'YYYY-MM-DD') AS day, views, visitors, visits FROM traffic_daily WHERE day >= $1 ORDER BY 1`))
        .map((r: any) => ({ day: r.day, views: Number(r.views), visitors: Number(r.visitors), visits: Number(r.visits) })),
      topPages: (await q('SELECT path, sum(views)::int AS views FROM traffic_pages WHERE day >= $1 GROUP BY path ORDER BY 2 DESC, 1 LIMIT 10', [topSince]))
        .map((r: any) => ({ path: r.path, views: Number(r.views) })),
      referrers: (await q('SELECT host, sum(views)::int AS views FROM traffic_referrers WHERE day >= $1 GROUP BY host ORDER BY 2 DESC, 1 LIMIT 10', [topSince]))
        .map((r: any) => ({ host: r.host, views: Number(r.views) })),
    };
  }

  async memberPlaceCounts(): Promise<PlaceCountRaw[]> {
    const rows = (await this.db.query(`SELECT COALESCE(doc->>'country', '') AS country, COALESCE(doc->>'region', '') AS region, count(*)::int AS n
      FROM members WHERE status <> 'deleted' GROUP BY 1, 2`)).rows;
    return rows.map((r: any) => ({ country: r.country, region: r.region, n: Number(r.n) }));
  }
  async listMembersInPlace(place: { countries: string[]; regions?: string[] }, limit: number, offset: number) {
    const args: unknown[] = [limit, offset, place.countries];
    let where = `status <> 'deleted' AND COALESCE(doc->>'country', '') = ANY($3::text[])`;
    if (place.regions) { args.push(place.regions); where += ` AND COALESCE(doc->>'region', '') = ANY($4::text[])`; }
    const rows = (await this.db.query(`SELECT doc, count(*) OVER() AS total FROM members WHERE ${where} ORDER BY last_active_at DESC, id LIMIT $1 OFFSET $2`, args)).rows;
    return { total: Number(rows[0]?.total ?? 0), rows: rows.map((r: any) => r.doc as Member) };
  }

  async demographicRows(who: DemographicsWho, activeSince: string, skipFields: string[]): Promise<DemographicRow[]> {
    const args: unknown[] = [skipFields];
    let where = who === 'all' ? `status <> 'deleted'` : `status = 'active'`;
    if (who === 'active30') { args.push(activeSince); where += ' AND last_active_at >= $2'; }
    const rows = (await this.db.query(`SELECT id, gender, birth_year, profile_complete, display_name, doc->'seeking' AS seeking, doc->'seekingCouples' AS seeking_couples,
      doc->>'kind' AS kind, doc->'partner' AS partner, COALESCE(doc->'fields', '{}'::jsonb) - $1::text[] AS fields, doc->'imported' AS imported
      FROM members WHERE ${where} ORDER BY last_active_at DESC, id`, args)).rows;
    return rows.map((r: any) => ({
      id: r.id, gender: r.gender, birthYear: Number(r.birth_year), profileComplete: r.profile_complete, displayName: r.display_name, seeking: r.seeking ?? [],
      seekingCouples: r.seeking_couples ?? undefined, kind: r.kind ?? undefined, partner: r.partner ?? undefined, fields: r.fields, imported: r.imported ?? undefined,
    }));
  }

  async stats(nowIso: string) {
    const r = (await this.db.query(
      `SELECT
         (SELECT count(*) FROM members WHERE status <> 'deleted') AS members,
         (SELECT count(*) FROM members WHERE last_active_at >= $1::timestamptz - interval '1 day') AS active_today,
         (SELECT count(*) FROM members WHERE NOT (doc ? 'imported') AND created_at >= $1::timestamptz - interval '7 days') AS new_week,
         (SELECT count(*) FROM members WHERE premium) AS paid,
         (SELECT count(*) FROM messages WHERE at >= $1::timestamptz - interval '1 day') AS messages_today`, [nowIso])).rows[0];
    return {
      members: Number(r.members), activeToday: Number(r.active_today), newThisWeek: Number(r.new_week),
      paid: Number(r.paid), messagesToday: Number(r.messages_today),
    };
  }
}

function iso(v: Date | string) { return new Date(v).toISOString(); }
function like(r: any): Like { return { fromId: r.from_id, toId: r.to_id, at: iso(r.at), ...(r.vip ? { vip: true } : {}) }; }

function subRow(r: any): Subscription {
  return {
    id: r.id, memberId: r.member_id, provider: r.provider, providerRef: r.provider_ref, tier: r.tier, status: r.status,
    currentPeriodEnd: r.period_end ? iso(r.period_end) : undefined, createdAt: iso(r.created_at), updatedAt: iso(r.updated_at),
  };
}

function sendRow(r: any): MailSend {
  return {
    campaignId: r.campaign_id, memberId: r.member_id, status: r.status, attempts: r.attempts, nextAt: new Date(r.next_at).toISOString(),
    messageId: r.message_id ?? undefined, sentAt: r.sent_at ? new Date(r.sent_at).toISOString() : undefined, detail: r.detail ?? undefined,
  };
}
