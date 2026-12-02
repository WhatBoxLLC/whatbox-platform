-- Control database: shared by all sites. Holds only site configuration, admin accounts
-- and licensing/usage. No member data ever lives here.
CREATE TABLE IF NOT EXISTS sites (
  id          text PRIMARY KEY,
  slug        text UNIQUE NOT NULL,
  domains     text[] NOT NULL DEFAULT '{}',
  db_name     text NOT NULL,            -- this site's own database
  key_ref     text NOT NULL,            -- Key Vault secret name for this site's encryption key
  doc         jsonb NOT NULL,           -- Site object: theme, settings, fields, owners
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sites_domains_idx ON sites USING gin (domains);

CREATE TABLE IF NOT EXISTS admins (
  id     text PRIMARY KEY,
  email  text UNIQUE NOT NULL,
  doc    jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token       text PRIMARY KEY,
  admin_id    text NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  expires_at  timestamptz NOT NULL
);

-- Owner Admin sign-in codes (hashed), shared by every API instance.
CREATE TABLE IF NOT EXISTS admin_challenges (
  id          text PRIMARY KEY,
  admin_id    text NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  code_hash   text NOT NULL,
  expires_at  timestamptz NOT NULL,
  attempts    integer NOT NULL DEFAULT 0
);

-- Fixed-window rate limit counters (code sends, sign-ins). Old windows are pruned by the cleanup job.
CREATE TABLE IF NOT EXISTS rate_limits (
  key         text NOT NULL,
  win         bigint NOT NULL,
  n           integer NOT NULL,
  PRIMARY KEY (key, win)
);

-- Metering for licensing (base fee + usage surcharges). Counts only, no content.
CREATE TABLE IF NOT EXISTS usage_events (
  id       bigserial PRIMARY KEY,
  site_id  text NOT NULL REFERENCES sites(id),
  kind     text NOT NULL,               -- email | sms | ai_screen | storage_mb
  qty      integer NOT NULL DEFAULT 1,
  at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS usage_site_month_idx ON usage_events (site_id, at);

-- Who changed what in the admin tools. Ids only, never member names, contacts or messages.
CREATE TABLE IF NOT EXISTS audit_log (
  id          text PRIMARY KEY,
  at          timestamptz NOT NULL,
  actor_id    text NOT NULL,
  actor_email text NOT NULL,
  site_id     text,
  action      text NOT NULL,
  target      text,
  detail      text
);
CREATE INDEX IF NOT EXISTS audit_site_at_idx ON audit_log (site_id, at DESC);
CREATE INDEX IF NOT EXISTS audit_at_idx ON audit_log (at DESC);

ALTER TABLE rate_limits ADD COLUMN IF NOT EXISTS at timestamptz NOT NULL DEFAULT now();

-- Every email sent through the shared Azure email service (sign-in codes and announcements), so
-- announcements stay under Azure's hourly limit and leave room for codes, and Azure's delivery reports
-- can be matched to a site. No addresses or content. Cleanup keeps 30 days.
CREATE TABLE IF NOT EXISTS mail_log (
  id          bigserial PRIMARY KEY,
  site_id     text NOT NULL,             -- a site id, or 'admin' for admin codes
  kind        text NOT NULL,             -- code | admin_code | campaign | notice
  message_id  text,
  at          timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS mail_log_at_idx ON mail_log (at);
CREATE INDEX IF NOT EXISTS mail_log_msg_idx ON mail_log (message_id) WHERE message_id IS NOT NULL;

-- Admins stay signed in while they use the admin at least once every 30 days.
ALTER TABLE admin_sessions ADD COLUMN IF NOT EXISTS created_at timestamptz;
ALTER TABLE admin_sessions ADD COLUMN IF NOT EXISTS last_used_at timestamptz;
CREATE INDEX IF NOT EXISTS admin_sessions_admin_idx ON admin_sessions (admin_id);

-- Owner accounts: the business that owns sites (a customer). WhatBox's own account is built in
-- (acct_whatbox) and not stored here. Owner logins and sites point at an account by id in their doc.
CREATE TABLE IF NOT EXISTS owner_accounts (
  id   text PRIMARY KEY,
  doc  jsonb NOT NULL
);

-- Words to look for that a platform admin shared with every site. Only the words and their labels: never an
-- example, a member or the site it came from.
CREATE TABLE IF NOT EXISTS shared_ai_patterns (
  id   text PRIMARY KEY,
  doc  jsonb NOT NULL
);
