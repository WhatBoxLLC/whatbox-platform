// Where to go after signing in. After a code sign-in, members with no password or passkey get one
// gentle offer to make next time faster; "Not now" hides it for 30 days on that device.
import type { MemberApi, MyProfile } from '@whatbox/core';
import { router } from 'expo-router';
import { storage } from './storage';

const NOT_NOW = (site: string) => `whatbox.faster-sign-in.later.${site}`;
const LATER_MS = 30 * 86_400_000;

// A signed-out visitor who opened a group link (from the public group page) goes back to it after
// signing in or finishing their profile. Kept in memory: the sign-in flow stays in the app.
let returnTo: string | null = null;
export function setReturnTo(path: string | null) { returnTo = path && /^\/groups\/[A-Za-z0-9_-]+$/.test(path) ? path : null; }
/** Where to go once the profile is done: the saved group link, else Discover. */
export function takeReturnTo(): string {
  const p = returnTo ?? '/discover';
  returnTo = null;
  return p;
}

export function afterSignIn(me: MyProfile | null) {
  router.replace((me?.member.profileComplete ? takeReturnTo() : '/onboarding') as never);
}

export async function afterCodeSignIn(api: MemberApi, me: MyProfile | null) {
  if (!me?.member.profileComplete) return afterSignIn(me);
  try {
    const later = Number(await storage.get(NOT_NOW(api.siteKey)));
    if (!(later && Date.now() - later < LATER_MS)) {
      const sec = await api.security();
      if (!sec.hasPassword && sec.passkeys.length === 0) { router.replace('/faster-sign-in'); return; }
    }
  } catch { /* never block sign-in on this */ }
  afterSignIn(me);
}

export async function fasterSignInNotNow(siteKey: string) {
  await storage.set(NOT_NOW(siteKey), String(Date.now()));
}
