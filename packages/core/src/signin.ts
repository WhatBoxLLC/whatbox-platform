// Faster sign-in for returning members: how long a device stays signed in, optional passwords and
// passkeys. The emailed code always keeps working, as the fallback and for recovery.
import type { PasswordHasher, SecurityChange } from './repo';
import type { SignupSource } from './signup-source';
import { RuleError } from './rules';
import type { ClientPlatform, Site } from './types';

const DAY = 86_400_000;
/** A member's own device stays signed in while it is used at least once every 90 days. */
export const MEMBER_SESSION_IDLE_MS = 90 * DAY;
/** "Not my device": signed out after 12 hours, however much it is used. */
export const SHORT_SESSION_MS = 12 * 3_600_000;
/** Owner and Platform Admins: signed out after 30 days without use. */
export const ADMIN_SESSION_IDLE_MS = 30 * DAY;
/** Sliding expiry is written at most this often, so ordinary requests don't all write to the database. */
export const SESSION_TOUCH_MS = DAY;
/** Adding a password or passkey needs a sign-in or confirmation this recent on that device. */
export const REAUTH_WINDOW_MS = 30 * 60_000;
/** Oldest sessions beyond this many per member are signed out. */
export const MAX_SESSIONS = 20;

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;
/** Wrong passwords in a row before the account is locked for a while (the emailed code still works). */
export const PASSWORD_LOCK_AFTER = 5;

/** How long to lock password sign-in after `fails` wrong tries in a row: 15 minutes, doubling each round, at most a day. */
export function passwordLockMs(fails: number): number {
  if (fails < PASSWORD_LOCK_AFTER) return 0;
  const round = Math.floor(fails / PASSWORD_LOCK_AFTER) - 1;
  return Math.min(15 * 60_000 * 2 ** round, DAY);
}

// The most common passwords that are 10+ characters. Anything on this list is refused.
const COMMON = new Set([
  '1234567890', '0123456789', '0987654321', '1111111111', '1q2w3e4r5t', 'qwertyuiop', 'password12', 'password123',
  'password1234', 'iloveyou12', 'iloveyou123', 'qwerty1234', 'qwerty12345', 'abc1234567', 'abcdefghij', 'letmein123',
  'welcome123', 'welcome1234', 'football123', 'baseball123', 'princess123', 'sunshine123', 'superman123', 'trustno1234',
  'changeme123', 'passw0rd123', 'p@ssw0rd123', 'p@ssword123', 'administrator', 'aaaaaaaaaa', '1234554321', '1q2w3e4r5t6y',
  'zaq12wsxcde', 'qazwsxedcrfv', 'asdfghjkl1', 'asdfghjkl;', 'mypassword', 'mypassword1', 'mypassword123', 'secret1234',
]);

/** Throws a friendly RuleError when the password is too weak. */
export function checkPasswordStrength(password: string, ctx: { email?: string; siteName?: string } = {}) {
  if (password.length < PASSWORD_MIN) throw new RuleError('weak_password', `Use at least ${PASSWORD_MIN} characters. A short phrase is easiest to remember.`);
  if (password.length > PASSWORD_MAX) throw new RuleError('weak_password', `Use at most ${PASSWORD_MAX} characters.`);
  const lower = password.toLowerCase();
  if (COMMON.has(lower) || /^(.)\1+$/.test(password) || /^(?:0123456789|1234567890|abcdefghij)+/.test(lower)) {
    throw new RuleError('weak_password', 'That password is too common. Try a short phrase only you would know.');
  }
  const local = ctx.email?.split('@')[0]?.toLowerCase();
  if (local && local.length >= 4 && lower.includes(local)) throw new RuleError('weak_password', "Don't use your email address in your password.");
  const site = ctx.siteName?.toLowerCase().replace(/\s+/g, '');
  if (site && lower.replace(/[^a-z]/g, '').startsWith(site) && lower.length < site.length + 6) {
    throw new RuleError('weak_password', "Don't base your password on the site's name.");
  }
}

/** What's wrong with a new password, in words for the member, or null when it's fine. */
export function passwordProblem(password: string, ctx: { email?: string; siteName?: string } = {}): string | null {
  try { checkPasswordStrength(password, ctx); return null; }
  catch (e) { return (e as Error).message; }
}

const te = new TextEncoder();
function b64(bytes: Uint8Array) { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); }
function unb64(s: string) { const bin = atob(s); const o = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i); return o; }

/** PBKDF2-SHA256 from WebCrypto, for the preview and tests (the API uses argon2id). Format: pbkdf2$<iterations>$<salt>$<hash>. */
export class Pbkdf2Hasher implements PasswordHasher {
  constructor(private iterations = 210_000) {}
  private async derive(password: string, salt: Uint8Array, iterations: number) {
    const subtle = (globalThis as any).crypto.subtle as SubtleCrypto;
    const key = await subtle.importKey('raw', te.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256));
  }
  async hash(password: string) {
    const salt = new Uint8Array(16);
    (globalThis as any).crypto.getRandomValues(salt);
    return `pbkdf2$${this.iterations}$${b64(salt)}$${b64(await this.derive(password, salt, this.iterations))}`;
  }
  async verify(stored: string, password: string) {
    const [kind, it, salt, hash] = stored.split('$');
    if (kind !== 'pbkdf2' || !it || !salt || !hash) return false;
    const got = await this.derive(password, unb64(salt), Number(it));
    const want = unb64(hash);
    if (got.length !== want.length) return false;
    let diff = 0;
    for (let i = 0; i < got.length; i++) diff |= got[i] ^ want[i];
    return diff === 0;
  }
}

/** A short, human name for a signed-in device, from the app platform and browser user agent. No version numbers. */
export function deviceLabel(platform: ClientPlatform | undefined, userAgent: string | undefined): string {
  if (platform === 'ios') return 'iPhone or iPad app';
  if (platform === 'android') return 'Android app';
  const ua = userAgent ?? '';
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows' : /Macintosh|Mac OS X/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : '';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox\/|FxiOS/.test(ua) ? 'Firefox'
    : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  if (browser && os) return `${browser} on ${os}`;
  return browser || os || 'Web browser';
}

/** The email sent when sign-in options change, so a member notices if someone else did it. */
export function securityNoticeContent(site: Site, change: SecurityChange) {
  const what: Record<SecurityChange, string> = {
    password_set: 'A password was added to your account',
    password_changed: 'Your password was changed',
    password_removed: 'Your password was removed',
    passkey_added: 'A passkey (Face ID, fingerprint or device PIN) was added to your account',
    passkey_removed: 'A passkey was removed from your account',
  };
  const line = what[change];
  const subject = `${site.name}: your sign-in settings changed`;
  const text = `${line}.\n\nIf this was you, there is nothing to do.\n\nIf it wasn't you, sign in with a code sent to this email, open Settings, remove anything you don't recognise and choose "Sign out everywhere". Then reply to this email so we can help.`;
  const html = `<p style="font:16px/1.5 sans-serif">${line}.</p><p style="font:16px/1.5 sans-serif">If this was you, there is nothing to do.</p><p style="font:16px/1.5 sans-serif">If it wasn't you, sign in with a code sent to this email, open Settings, remove anything you don't recognise and choose <b>Sign out everywhere</b>. Then reply to this email so we can help.</p>`;
  return { subject, text, html };
}

/** What a member sees under Settings > Sign-in and security. */
export interface SecurityInfo {
  hasPassword: boolean;
  passwordSetAt?: string;
  passkeysAvailable: boolean; // false where the server has no passkey support (preview)
  passkeys: { id: string; name: string; createdAt: string; lastUsedAt?: string }[];
  devices: { id: string; device: string; method?: string; createdAt?: string; lastUsedAt?: string; current: boolean }[];
  /** Signed in or confirmed on this device in the last 30 minutes, so passwords and passkeys can be added without a new code. */
  recent: boolean;
}
export interface SignInOptions { remember?: boolean; /** New accounts: where they came from (signup-source.ts). */ source?: SignupSource }
