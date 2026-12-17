// Reddit Pixel in the member app, web only, never the native apps. Only two things are ever sent:
// a PageVisit + Lead when the Join page opens, and ONE SignUp when a new member finishes sign-up. Signed-in pages send
// nothing else. Never advanced matching: no email, phone, external id or device id goes to Reddit.
//
// Allowed when the site owner turned the Reddit Pixel on AND either
//  - the visitor accepted cookies on the public site (the Join link carries rd=1), or
//  - the owner switched the cookie popup off with trackers on (site.cookieConsent 'auto'),
// unless the visitor pressed "No thanks" on the public site (the Join link carries rd=0).
// A visitor who came straight to the Join page (no rd) is counted only under 'auto'.
import type { PublicSite } from '@whatbox/core';
import { Platform } from 'react-native';
import { storage } from './storage';

const CONSENT = (site: string) => `whatbox.reddit-consent.${site}`;
const SENT = (site: string) => `whatbox.reddit-signup-sent.${site}`;

async function allowed(site: PublicSite, siteKey: string): Promise<boolean> {
  if (Platform.OS !== 'web' || !site.redditPixel) return false;
  const c = await storage.get(CONSENT(siteKey));
  if (c === '1') return true;
  if (c === '0') return false;
  return site.cookieConsent === 'auto';
}

let ready = '';
function pixel(pixelId: string) {
  const w = window as any;
  if (!w.rdt) {
    // Reddit's standard loader, written out: queues calls until pixel.js arrives.
    const p: any = function (...args: unknown[]) { p.sendEvent ? p.sendEvent.apply(p, args) : p.callQueue.push(args); };
    p.callQueue = [];
    w.rdt = p;
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.redditstatic.com/ads/pixel.js?pixel_id=' + encodeURIComponent(pixelId);
    document.head.appendChild(s);
  }
  if (ready !== pixelId) {
    ready = pixelId;
    w.rdt('init', pixelId); // no advanced matching
  }
  return w.rdt as (...args: unknown[]) => void;
}

let joinViewSent = false;
/** The Join page (not Sign in) was opened: one PageVisit and one Lead. Lead is sent here, not on the public
 *  site's Join click, because leaving that page cuts the click's request off before it reaches Reddit. */
export async function trackRedditJoinPage(site: PublicSite, siteKey: string, rd: string | undefined) {
  try {
    if (Platform.OS === 'web' && (rd === '1' || rd === '0')) await storage.set(CONSENT(siteKey), rd);
    if (joinViewSent || !(await allowed(site, siteKey))) return;
    joinViewSent = true;
    const rdt = pixel(site.redditPixel!.pixelId);
    rdt('track', 'PageVisit');
    rdt('track', 'Lead'); // no parameters
  } catch { /* never block sign-up */ }
}

/** Sign-up just finished: send SignUp if allowed, at most once per site on this device. */
export async function trackRedditSignUpDone(site: PublicSite, siteKey: string) {
  try {
    if (site.redditPixel?.serverSignups) return; // WhatBox's server already counts every sign-up
    if (!(await allowed(site, siteKey)) || (await storage.get(SENT(siteKey)))) return;
    await storage.set(SENT(siteKey), '1');
    pixel(site.redditPixel!.pixelId)('track', 'SignUp'); // no parameters
  } catch { /* never block sign-up */ }
}
