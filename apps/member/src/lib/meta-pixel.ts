// Meta (Facebook) Pixel in the member app: ONE event, CompleteRegistration, sent once when a new member
// finishes sign-up on the web. Nothing else is ever sent from signed-in pages, and never from the
// native apps. It only runs if the site owner turned the Pixel on AND the visitor accepted Meta's
// cookies on the public site (the Join link carries fb=1 then). No email, name or other details.
import type { PublicSite } from '@whatbox/core';
import { Platform } from 'react-native';
import { storage } from './storage';

const CONSENT = (site: string) => `whatbox.meta-consent.${site}`;
const SENT = (site: string) => `whatbox.meta-signup-sent.${site}`;

/** On the Join page: remember that the visitor accepted Meta cookies on the public site. */
export async function rememberMetaConsent(siteKey: string, fb: string | undefined) {
  if (Platform.OS === 'web' && fb === '1') await storage.set(CONSENT(siteKey), '1');
}

/** Sign-up just finished: send CompleteRegistration if allowed, at most once per site on this device. */
export async function trackSignUpDone(site: PublicSite, siteKey: string) {
  try {
    const px = site.metaPixel;
    if (Platform.OS !== 'web' || !px) return;
    if ((await storage.get(CONSENT(siteKey))) !== '1' || (await storage.get(SENT(siteKey)))) return;
    await storage.set(SENT(siteKey), '1');
    const w = window as any;
    if (!w.fbq) {
      const n: any = function (...args: unknown[]) { n.callMethod ? n.callMethod.apply(n, args) : n.queue.push(args); };
      w.fbq = n; w._fbq = n; n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
      const s = document.createElement('script');
      s.async = true;
      s.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(s);
    }
    w.fbq('set', 'autoConfig', false, px.pixelId); // no automatic events on member pages, any site
    w.fbq('init', px.pixelId); // no advanced matching
    w.fbq('track', 'CompleteRegistration'); // no parameters, and no PageView
  } catch { /* never block sign-up */ }
}
