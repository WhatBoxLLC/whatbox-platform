-- One of these databases per site. Queryable columns are real columns; the full record is in doc.
-- Contact details are stored only as HMAC hashes and AES-GCM ciphertext using this site's own key.
CREATE TABLE IF NOT EXISTS members (
  id                text PRIMARY KEY,
  status            text NOT NULL,
  profile_complete  boolean NOT NULL,
  display_name      text NOT NULL,
  gender            text NOT NULL,
  birth_year        integer NOT NULL,
  lat               double precision NOT NULL,
  lng               double precision NOT NULL,
  city              text NOT NULL,
  premium           boolean NOT NULL, -- true for Paid or VIP; the tier itself is in doc
  email_hash        text UNIQUE,
  phone_hash        text UNIQUE,
  created_at        timestamptz NOT NULL,
  last_active_at    timestamptz NOT NULL,
  doc               jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS members_search_idx ON members (status, profile_complete, gender, birth_year);
CREATE INDEX IF NOT EXISTS members_geo_idx ON members (lat, lng);
CREATE INDEX IF NOT EXISTS members_active_idx ON members (last_active_at DESC);
-- HMACs of Apple / Google subject ids for social sign-in
ALTER TABLE members ADD COLUMN IF NOT EXISTS identity_hashes text[] NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS members_identity_idx ON members USING gin (identity_hashes);

CREATE TABLE IF NOT EXISTS photos (
  id         text PRIMARY KEY,
  member_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('main','public','private')),
  rating     text NOT NULL CHECK (rating IN ('safe','suggestive','explicit')),
  status     text NOT NULL,
  sort       bigint NOT NULL,
  doc        jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS photos_member_idx ON photos (member_id, sort);

CREATE TABLE IF NOT EXISTS private_access (
  owner_id    text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  viewer_id   text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  status      text NOT NULL,
  updated_at  timestamptz NOT NULL,
  PRIMARY KEY (owner_id, viewer_id)
);
CREATE INDEX IF NOT EXISTS access_viewer_idx ON private_access (viewer_id);

CREATE TABLE IF NOT EXISTS likes (
  from_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  to_id    text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  at       timestamptz NOT NULL,
  PRIMARY KEY (from_id, to_id)
);
CREATE INDEX IF NOT EXISTS likes_to_idx ON likes (to_id);
-- VIP like: the sender spent tokens to be shown first
ALTER TABLE likes ADD COLUMN IF NOT EXISTS vip boolean NOT NULL DEFAULT false;

-- Private bookmarks. Never shown to the other person.
CREATE TABLE IF NOT EXISTS favorites (
  from_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  to_id    text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  at       timestamptz NOT NULL,
  PRIMARY KEY (from_id, to_id)
);

-- "Not for me" in Discover. The profile can come back after the site's cooldown.
CREATE TABLE IF NOT EXISTS passes (
  from_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  to_id    text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  at       timestamptz NOT NULL,
  PRIMARY KEY (from_id, to_id)
);

CREATE TABLE IF NOT EXISTS views (
  viewer_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  viewed_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  at         timestamptz NOT NULL,
  PRIMARY KEY (viewer_id, viewed_id)
);
CREATE INDEX IF NOT EXISTS views_viewed_idx ON views (viewed_id);

CREATE TABLE IF NOT EXISTS blocks (
  blocker_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  blocked_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  at          timestamptz NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id)
);
CREATE INDEX IF NOT EXISTS blocks_blocked_idx ON blocks (blocked_id);

CREATE TABLE IF NOT EXISTS messages (
  id       text PRIMARY KEY,
  from_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  to_id    text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  at       timestamptz NOT NULL,
  held     boolean NOT NULL,
  read_at  timestamptz,
  doc      jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_pair_idx ON messages (from_id, to_id, at);
CREATE INDEX IF NOT EXISTS messages_to_idx ON messages (to_id, at);

CREATE TABLE IF NOT EXISTS contact_optins (
  member_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  other_id   text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  at         timestamptz NOT NULL,
  PRIMARY KEY (member_id, other_id)
);

CREATE TABLE IF NOT EXISTS reports (
  id           text PRIMARY KEY,
  reporter_id  text NOT NULL,
  target_id    text NOT NULL,
  reason       text NOT NULL,
  at           timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS reports_target_idx ON reports (target_id);

CREATE TABLE IF NOT EXISTS moderation (
  id          text PRIMARY KEY,
  status      text NOT NULL,
  created_at  timestamptz NOT NULL,
  doc         jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS moderation_status_idx ON moderation (status, created_at DESC);

-- Site-run events (members only) and who is going.
CREATE TABLE IF NOT EXISTS events (
  id         text PRIMARY KEY,
  starts_at  timestamptz NOT NULL,
  doc        jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS event_rsvps (
  event_id   text NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  member_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  status     text NOT NULL,
  at         timestamptz NOT NULL,
  PRIMARY KEY (event_id, member_id)
);
CREATE INDEX IF NOT EXISTS rsvps_member_idx ON event_rsvps (member_id);

-- Site news on the member home page (members only; each post can be aimed at some members).
CREATE TABLE IF NOT EXISTS news (
  id          text PRIMARY KEY,
  created_at  timestamptz NOT NULL,
  doc         jsonb NOT NULL
);
-- Regional groups (members only inside; the public page never lists who is in a group).
CREATE TABLE IF NOT EXISTS groups (
  id    text PRIMARY KEY,
  doc   jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS group_members (
  group_id   text NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  member_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  doc        jsonb NOT NULL,
  PRIMARY KEY (group_id, member_id)
);
CREATE INDEX IF NOT EXISTS group_members_member_idx ON group_members (member_id);
CREATE TABLE IF NOT EXISTS group_posts (
  id         text PRIMARY KEY,
  group_id   text NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  member_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  kind       text NOT NULL,
  at         timestamptz NOT NULL,
  doc        jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS group_posts_idx ON group_posts (group_id, kind, at DESC);

CREATE TABLE IF NOT EXISTS pages (
  slug  text PRIMARY KEY,
  doc   jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS challenges (
  id          text PRIMARY KEY,
  expires_at  timestamptz NOT NULL,
  doc         jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token       text PRIMARY KEY,
  member_id   text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  expires_at  timestamptz NOT NULL
);

-- Expo push tokens (APNs / FCM behind them). Notifications never include message text or names.
CREATE TABLE IF NOT EXISTS push_tokens (
  token      text PRIMARY KEY,
  member_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  platform   text NOT NULL,
  at         timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS push_member_idx ON push_tokens (member_id);

-- Billing. The processor holds the card; we keep only its subscription id and status.
CREATE TABLE IF NOT EXISTS subscriptions (
  id           text PRIMARY KEY,
  member_id    text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  provider     text NOT NULL,
  provider_ref text NOT NULL DEFAULT '',
  tier         text NOT NULL,
  status       text NOT NULL,
  period_end   timestamptz,
  created_at   timestamptz NOT NULL,
  updated_at   timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS subs_member_idx ON subscriptions (member_id);
CREATE INDEX IF NOT EXISTS subs_ref_idx ON subscriptions (provider, provider_ref);

-- Webhook replay guard: each provider event is applied once.
CREATE TABLE IF NOT EXISTS webhook_events (
  provider text NOT NULL,
  event_id text NOT NULL,
  at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, event_id)
);

-- Admin dashboard counters. Counts only: no IP addresses, no cookies, nothing shared with other sites.
-- One row per member per day they used the site (daily / weekly / monthly active members).
CREATE TABLE IF NOT EXISTS member_days (
  day        date NOT NULL,
  member_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  PRIMARY KEY (day, member_id)
);
-- Simple daily counters, e.g. sign_ins.
CREATE TABLE IF NOT EXISTS daily_counts (
  metric  text NOT NULL,
  day     date NOT NULL,
  n       integer NOT NULL DEFAULT 0,
  PRIMARY KEY (metric, day)
);
-- Public page views, counted without cookies. A visitor is a hash of IP + browser with a random salt
-- that changes every day; the salt and the hashes are deleted after 2 days, so nobody (us included)
-- can link a visitor across days or back to an IP address. Only the daily totals are kept.
CREATE TABLE IF NOT EXISTS traffic_salts (
  day   date PRIMARY KEY,
  salt  text NOT NULL
);
CREATE TABLE IF NOT EXISTS traffic_visitors (
  day      date NOT NULL,
  visitor  text NOT NULL,
  last_at  timestamptz NOT NULL,
  PRIMARY KEY (day, visitor)
);
CREATE TABLE IF NOT EXISTS traffic_daily (
  day       date PRIMARY KEY,
  views     integer NOT NULL DEFAULT 0,
  visitors  integer NOT NULL DEFAULT 0,
  visits    integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS traffic_pages (
  day    date NOT NULL,
  path   text NOT NULL,
  views  integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, path)
);
CREATE TABLE IF NOT EXISTS traffic_referrers (
  day    date NOT NULL,
  host   text NOT NULL, -- '' = direct or unknown
  views  integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, host)
);
-- Start the active-member history from what we already know: each member's last active day.
-- Imported members count only once they have used the new site.
-- Dashboard days are US Central (REPORT_TIME_ZONE in core analytics.ts), so the backfill files each member
-- under their last active day in Central time too.
INSERT INTO member_days (day, member_id)
  SELECT (last_active_at AT TIME ZONE 'America/Chicago')::date, id FROM members
  WHERE NOT (doc ? 'imported') OR last_active_at > (doc->'imported'->>'at')::timestamptz
  ON CONFLICT DO NOTHING;

-- Deleted accounts are kept (hidden) for about 6 months, then erased by cleanup.
CREATE INDEX IF NOT EXISTS members_deleted_idx ON members ((doc->>'deletedAt')) WHERE status = 'deleted';

-- Announcement emails (e.g. the relaunch note) and one row per member they go to.
CREATE TABLE IF NOT EXISTS campaigns (
  id          text PRIMARY KEY,
  created_at  timestamptz NOT NULL,
  doc         jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS mail_sends (
  campaign_id  text NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  member_id    text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  status       text NOT NULL,            -- waiting | sent | delivered | bounced | retry | failed | skipped
  attempts     integer NOT NULL DEFAULT 0,
  next_at      timestamptz NOT NULL,
  message_id   text,
  sent_at      timestamptz,
  detail       text,
  PRIMARY KEY (campaign_id, member_id)
);
CREATE INDEX IF NOT EXISTS mail_sends_due_idx ON mail_sends (campaign_id, next_at) WHERE status IN ('waiting', 'retry');
CREATE INDEX IF NOT EXISTS mail_sends_msg_idx ON mail_sends (message_id) WHERE message_id IS NOT NULL;

-- Stay signed in: device name, how they signed in, last use (sliding 90-day expiry). Older rows have no doc.
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS doc jsonb;
CREATE INDEX IF NOT EXISTS sessions_member_idx ON sessions (member_id);

-- Optional passwords (argon2id hashes) and passkeys (public keys only). Never part of the member record.
CREATE TABLE IF NOT EXISTS credentials (
  id          text PRIMARY KEY,           -- pw_<member id> or pk_<credential id>
  member_id   text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  kind        text NOT NULL,              -- password | passkey
  doc         jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS credentials_member_idx ON credentials (member_id);

-- Who signed in on which day (for the dashboard's sign-ins drill-down). Admin only.
CREATE TABLE IF NOT EXISTS member_sign_ins (
  day        date NOT NULL,
  member_id  text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  n          integer NOT NULL DEFAULT 1,
  PRIMARY KEY (day, member_id)
);

-- The member_days backfill above used to file by UTC day, so members last active after 6 PM Central (7 PM in
-- summer) were counted as active "tomorrow". Remove those rows: a day after their last activity, with no sign-in that day.
DELETE FROM member_days d USING members m
  WHERE d.member_id = m.id
    AND d.day = (m.last_active_at AT TIME ZONE 'UTC')::date
    AND d.day > (m.last_active_at AT TIME ZONE 'America/Chicago')::date
    AND NOT EXISTS (SELECT 1 FROM member_sign_ins s WHERE s.member_id = d.member_id AND s.day = d.day);

-- Fake-profile checks: the same photo on two accounts (picture fingerprint), and each gender's usual likes per day.
-- A re-saved copy differs in a few bits, so candidates share any one of the four 16-bit quarters, then the
-- app keeps those within a few bits (fake-profile.ts sameFingerprint).
CREATE INDEX IF NOT EXISTS photos_fp1_idx ON photos (substr(doc->>'fingerprint', 1, 4)) WHERE doc->>'fingerprint' IS NOT NULL;
CREATE INDEX IF NOT EXISTS photos_fp2_idx ON photos (substr(doc->>'fingerprint', 5, 4)) WHERE doc->>'fingerprint' IS NOT NULL;
CREATE INDEX IF NOT EXISTS photos_fp3_idx ON photos (substr(doc->>'fingerprint', 9, 4)) WHERE doc->>'fingerprint' IS NOT NULL;
CREATE INDEX IF NOT EXISTS photos_fp4_idx ON photos (substr(doc->>'fingerprint', 13, 4)) WHERE doc->>'fingerprint' IS NOT NULL;
CREATE INDEX IF NOT EXISTS likes_at_idx ON likes (at);

-- "Missed by WhatBox AI": what an admin taught the checks on this site (an example, a note, words to look for).
-- Kept per site; when a member is erased, the example is dropped from the lesson and the words and note stay.
CREATE TABLE IF NOT EXISTS ai_lessons (
  id          text PRIMARY KEY,
  created_at  timestamptz NOT NULL,
  doc         jsonb NOT NULL
);

-- "See translation": each text translated once per language and reused. Erased with the member who wrote
-- the text; translations older than 180 days are dropped by the clean-up job.
CREATE TABLE IF NOT EXISTS translations (
  id          text PRIMARY KEY,            -- tr_ + HMAC of the target language and text (site key)
  member_id   text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  at          timestamptz NOT NULL,
  doc         jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS translations_at_idx ON translations (at);
CREATE INDEX IF NOT EXISTS translations_member_idx ON translations (member_id);

-- Blurred suggestive/nude private photos a member tapped open on purpose: kept as a record of that choice.
-- Erased with either member.
CREATE TABLE IF NOT EXISTS photo_reveals (
  id          text PRIMARY KEY,
  viewer_id   text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  owner_id    text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  at          timestamptz NOT NULL,
  doc         jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS photo_reveals_viewer_idx ON photo_reveals (viewer_id, at);
CREATE INDEX IF NOT EXISTS photo_reveals_owner_idx ON photo_reveals (owner_id, at);

-- Member feedback to the site's team (questions, ideas, problems) and the team's replies. Erased with the member.
CREATE TABLE IF NOT EXISTS feedback (
  id          text PRIMARY KEY,
  member_id   text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  updated_at  timestamptz NOT NULL,
  doc         jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS feedback_member_idx ON feedback (member_id);
CREATE INDEX IF NOT EXISTS feedback_updated_idx ON feedback (updated_at);

-- What happened to each sign-in code: sent, delivered, or why not (code-delivery.ts). The address is only the
-- site's lookup hash and an encrypted masked copy; the code is never here. Cleanup keeps 30 days.
CREATE TABLE IF NOT EXISTS code_sends (
  id           text PRIMARY KEY,
  target_hash  text NOT NULL,
  at           timestamptz NOT NULL,
  doc          jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS code_sends_target_idx ON code_sends (target_hash, at);
CREATE INDEX IF NOT EXISTS code_sends_at_idx ON code_sends (at);
CREATE INDEX IF NOT EXISTS code_sends_msg_idx ON code_sends ((doc->>'messageId')) WHERE doc->>'messageId' IS NOT NULL;
