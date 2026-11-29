// Passkeys (Face ID, fingerprint, Windows Hello) in the browser. The iPhone and Android apps don't offer
// them yet: that needs the app's Apple Team ID and Android signing key published on each site's domain,
// which comes with the app store accounts. In the apps, members stay signed in and can use a password.
import { browserSupportsWebAuthn, startAuthentication, startRegistration, WebAuthnError } from '@simplewebauthn/browser';
import { Platform } from 'react-native';

export function passkeysSupported(): boolean {
  if (Platform.OS !== 'web') return false;
  try { return browserSupportsWebAuthn(); } catch { return false; }
}

/** What to call the new passkey in Settings, e.g. "iPhone" or "Windows". */
export function passkeyDeviceName(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua)) return 'iPad';
  if (/Android/.test(ua)) return 'Android phone';
  if (/Macintosh/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows';
  if (/CrOS/.test(ua)) return 'Chromebook';
  return 'Passkey';
}

/** Null when the member closed the prompt; throws a friendly message otherwise. */
export async function createPasskey(options: unknown) {
  try { return await startRegistration({ optionsJSON: options as never }); }
  catch (e) { return handle(e); }
}

export async function signPasskey(options: unknown) {
  try { return await startAuthentication({ optionsJSON: options as never }); }
  catch (e) { return handle(e); }
}

function handle(e: unknown): null {
  const name = (e as { name?: string })?.name;
  if (name === 'NotAllowedError' || name === 'AbortError') return null; // cancelled, or timed out
  if (e instanceof WebAuthnError && e.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED') throw new Error('This device already has a passkey for your account.');
  throw new Error("This device couldn't make a passkey. You can still sign in with a code or a password.");
}
