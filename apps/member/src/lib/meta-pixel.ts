// Meta (Facebook) Pixel in the member app, web only, never the native apps. Only two things are ever sent:
// a PageView on the Join page, and ONE CompleteRegistration when a new member finishes sign-up. Signed-in
// pages send nothing else. No email, name or other details, and Meta's automatic events are off.
//
// Allowed when the site owner turned the Pixel on AND either
//  - the visitor accepted Meta cookies on the public site (the Join link carries fb=1), or
//  - the owner switched the cookie popup off with trackers on (site.cookieConsent 'auto'),
// unless the visitor pressed "No thanks" on the public site (the Join link carries fb=0).
//
// When WhatBox's server counts sign-ups instead (site.metaPixel.serverSignups, the health-related sites), the
// member app loads no Pixel at all: the server sends one anonymous CompleteRegistration for every sign-up.
import type { PublicSite } from '@whatbox/core';
import { Platform } from 'react-native';
import { storage } from './storage';

const CONSENT = (site: string) => `whatbox.meta-consent.${site}`;
const SENT = (site: string) => `whatbox.meta-signup-sent.${site}`;

/** On the Join page: remember the visitor's cookie choice from the public site (fb=1 yes, fb=0 no). */
export async function rememberMetaConsent(siteKey: string, fb: string | undefined) {
  if (Platform.OS === 'web' && (fb === '1' || fb === '0')) await storage.set(CONSENT(siteKey), fb);
}

async function allowed(site: PublicSite, siteKey: string): Promise<boolean> {
  if (Platform.OS !== 'web' || !site.metaPixel || site.metaPixel.serverSignups) return false;
  const c = await storage.get(CONSENT(siteKey));
  if (c === '1') return true;
  if (c === '0') return false;
  return site.cookieConsent === 'auto';
}

let ready = '';
function pixel(pixelId: string) {
  const w = window as any;
  if (!w.fbq) {
    const n: any = function (...args: unknown[]) { n.callMethod ? n.callMethod.apply(n, args) : n.queue.push(args); };
    w.fbq = n; w._fbq = n; n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(s);
  }
  if (ready !== pixelId) {
    ready = pixelId;
    w.fbq('set', 'autoConfig', false, pixelId); // no automatic events on member pages, any site
    w.fbq('init', pixelId); // no advanced matching
  }
  return w.fbq as (...args: unknown[]) => void;
}

let joinViewSent = false;
/** The Join page (not Sign in) was opened: one PageView, so Meta sees the step before sign-up. */
export async function trackJoinPage(site: PublicSite, siteKey: string, fb: string | undefined) {
  try {
    await rememberMetaConsent(siteKey, fb);
    if (joinViewSent || !(await allowed(site, siteKey))) return;
    joinViewSent = true;
    pixel(site.metaPixel!.pixelId)('track', 'PageView');
  } catch { /* never block sign-up */ }
}

/** Sign-up just finished: send CompleteRegistration if allowed, at most once per site on this device. */
export async function trackSignUpDone(site: PublicSite, siteKey: string) {
  try {
    if (!(await allowed(site, siteKey)) || (await storage.get(SENT(siteKey)))) return;
    await storage.set(SENT(siteKey), '1');
    pixel(site.metaPixel!.pixelId)('track', 'CompleteRegistration'); // no parameters
  } catch { /* never block sign-up */ }
}
