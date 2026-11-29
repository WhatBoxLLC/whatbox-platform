// Passkeys (WebAuthn): Face ID, fingerprint, Windows Hello, a phone or a security key.
// A passkey belongs to the site's own domain (afterh.com), so it works on app.afterh.com and can
// never be used on another WhatBox site. Local dev uses "localhost".
import type { PasskeyVerifier, Site } from '@whatbox/core';
import {
  generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticationResponseJSON, type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import { config } from './config';

/** The passkey's domain for a site, and the web addresses allowed to use it. */
export function passkeyRp(site: Site): { id: string; origins: string[] } {
  const d = (site.domains.find((x) => !x.endsWith('.localhost') && x !== 'localhost') ?? '').replace(/^www\./, '').toLowerCase();
  const extra = config.passkeyOrigins;
  if (!d || config.passkeyRpId) return { id: config.passkeyRpId || 'localhost', origins: extra };
  return { id: d, origins: [`https://app.${d}`, `https://${d}`, `https://www.${d}`, ...extra] };
}

export class WebAuthnPasskeys implements PasskeyVerifier {
  async registrationOptions(site: Site, a: { userId: string; userName: string; exclude: { id: string; transports?: string[] }[] }) {
    const rp = passkeyRp(site);
    const options = await generateRegistrationOptions({
      rpName: site.name, rpID: rp.id,
      userName: a.userName, userDisplayName: a.userName,
      userID: new TextEncoder().encode(a.userId),
      attestationType: 'none',
      excludeCredentials: a.exclude,
      // A discoverable passkey lets members sign in without typing their email first.
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    });
    return { options, challenge: options.challenge };
  }

  async verifyRegistration(site: Site, response: unknown, challenge: string) {
    const rp = passkeyRp(site);
    const v = await verifyRegistrationResponse({
      response: response as RegistrationResponseJSON, expectedChallenge: challenge,
      expectedOrigin: rp.origins, expectedRPID: rp.id, requireUserVerification: true,
    });
    if (!v.verified) throw new Error('passkey registration not verified');
    const c = v.registrationInfo.credential;
    return {
      credentialId: c.id, publicKey: isoBase64URL.fromBuffer(c.publicKey), counter: c.counter,
      transports: c.transports, backedUp: v.registrationInfo.credentialBackedUp,
    };
  }

  async authenticationOptions(site: Site) {
    const options = await generateAuthenticationOptions({ rpID: passkeyRp(site).id, userVerification: 'required' });
    return { options, challenge: options.challenge };
  }

  async verifyAuthentication(site: Site, response: unknown, challenge: string, cred: { credentialId: string; publicKey: string; counter: number; transports?: string[] }) {
    const rp = passkeyRp(site);
    const v = await verifyAuthenticationResponse({
      response: response as AuthenticationResponseJSON, expectedChallenge: challenge,
      expectedOrigin: rp.origins, expectedRPID: rp.id, requireUserVerification: true,
      credential: { id: cred.credentialId, publicKey: isoBase64URL.toBuffer(cred.publicKey), counter: cred.counter, transports: cred.transports as never },
    });
    if (!v.verified) throw new Error('passkey not verified');
    return { newCounter: v.authenticationInfo.newCounter };
  }
}

export function createPasskeys(): PasskeyVerifier | undefined {
  return config.passkeys ? new WebAuthnPasskeys() : undefined;
}
