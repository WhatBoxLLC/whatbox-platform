// Where a new member came from (see packages/core/src/signup-source.ts). The Join page notes it once, from the
// public site's Join link (src_* / utm_* parameters) or, when someone opens the Join page directly, from this
// page's own address and referrer. It is kept in this tab only (sessionStorage), sent once with the sign-up,
// then cleared. The server keeps it on new accounts only. Nothing goes to any third party.
import { signupSourceFromPage, signupSourceFromParams, type SignupSource } from '@whatbox/core';
import { Platform } from 'react-native';
import { tabStorage } from './storage';

const KEY = 'whatbox.signup-source';
let memory: SignupSource | undefined;

/** On the Join page (not Sign in). Link parameters win; otherwise the first direct visit in this tab counts. */
export function noteJoinVisit(params: Record<string, string | string[] | undefined>) {
  try {
    if (Platform.OS !== 'web') { memory = memory ?? { app: Platform.OS === 'ios' ? 'ios' : 'android' }; return; }
    const fromLink = signupSourceFromParams(params);
    if (!fromLink && signupSource()) return;
    const src = fromLink ?? signupSourceFromPage(window.location.href, document.referrer, { app: true });
    memory = src;
    tabStorage.set(KEY, JSON.stringify(src));
  } catch { /* never block sign-up */ }
}

export function signupSource(): SignupSource | undefined {
  if (memory) return memory;
  try { const v = tabStorage.get(KEY); return v ? (memory = JSON.parse(v) as SignupSource) : undefined; } catch { return undefined; }
}

/** After a sign-in: sent once, never again from this tab. */
export function clearSignupSource() {
  memory = undefined;
  tabStorage.set(KEY, null);
}
