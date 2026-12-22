// Shown once after a code sign-in to members with no password or passkey: make next time faster.
import { ApiError } from '@whatbox/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { fasterSignInNotNow } from '../lib/after-sign-in';
import { passkeysSupported } from '../lib/passkey';
import { useSession } from '../lib/session';
import { AuthFrame } from '../ui/AuthFrame';
import { Btn, ErrorText, H, Icon, Notice, Txt, useTheme } from '../ui/kit';
import { addPasskeyFlow, PasswordForm } from '../ui/SecurityCard';

export default function FasterSignIn() {
  const { api, site, siteKey, me } = useSession();
  const t = useTheme();
  const [mode, setMode] = useState<'pick' | 'password'>('pick');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const passkey = !!site.signIn?.passkeys && passkeysSupported();
  const go = () => router.replace(me?.member.profileComplete ? '/discover' : '/onboarding');
  const fail = (e: unknown) => setError(e instanceof ApiError && e.code === 'reauth_needed'
    ? 'That took a while, so for your security add it from Settings instead.'
    : e instanceof Error ? e.message : 'Something went wrong. Try again.');

  return (
    <AuthFrame back={false}>
      <View style={{ gap: 10 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="key" size={28} color={t.accent} />
        </View>
        <H size={30}>Skip the code next time?</H>
        <Txt sub>You'll stay signed in on this device for 90 days. For other devices, or after that, you can sign in {passkey ? 'with your face or fingerprint, or a password,' : 'with a password'} instead of waiting for an email.</Txt>
      </View>
      <View style={{ gap: 14, marginTop: 24 }}>
        {done ? (
          <>
            <Notice tone="success" icon="check">{done}</Notice>
            <Btn label="Continue" size="lg" onPress={go} />
          </>
        ) : mode === 'password' ? (
          <PasswordForm hasPassword={false} busy={busy === 'pw'} onCancel={() => { setError(null); setMode('pick'); }} error={error} onSave={async (pw) => {
            setBusy('pw'); setError(null);
            try { await api.setPassword(pw); setDone('Password saved. Next time choose "Use my password instead".'); }
            catch (e) { fail(e); } finally { setBusy(null); }
          }} />
        ) : (
          <>
            {passkey ? (
              <Btn label="Use Face ID or fingerprint" icon="key" size="lg" busy={busy === 'pk'} onPress={async () => {
                setBusy('pk'); setError(null);
                try { if (await addPasskeyFlow(api)) setDone('All set. Next time tap "Sign in with Face ID or fingerprint".'); }
                catch (e) { fail(e); } finally { setBusy(null); }
              }} />
            ) : null}
            <Btn label="Set a password" icon="lock" size="lg" kind={passkey ? 'secondary' : 'primary'} onPress={() => setMode('password')} />
            <Btn label="Not now" kind="ghost" onPress={async () => { await fasterSignInNotNow(siteKey); go(); }} />
            <Txt sub size={13}>You can change this any time in Settings. The emailed code always works too.</Txt>
          </>
        )}
        {mode === 'password' ? null : <ErrorText error={error} />}
      </View>
    </AuthFrame>
  );
}
