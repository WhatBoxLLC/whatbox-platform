import { ApiError, passwordProblem } from '@whatbox/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { passkeysSupported, signPasskey } from '../lib/passkey';
import { useSession } from '../lib/session';
import { afterSignIn } from '../lib/after-sign-in';
import { setPendingPassword } from '../lib/pending-password';
import { PasswordField } from './PasswordField';
import { SocialSignIn } from './SocialSignIn';
import { Btn, Check, ErrorText, Field, H, Icon, Segmented, Txt, useTheme } from './kit';

export function JoinForm({ title = 'Join free', signIn = false }: { title?: string; signIn?: boolean }) {
  const { api, site, signIn: keep } = useSession();
  const t = useTheme();
  const [channel, setChannel] = useState<'email' | 'phone'>('email');
  const [target, setTarget] = useState('');
  const [agree, setAgree] = useState(signIn);
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  // The apps are always on the member's own phone. On the web, a shared computer can opt out.
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState<null | 'code' | 'password' | 'passkey'>(null);
  const [error, setError] = useState<string | null>(null);
  const passkeys = signIn && !!site.signIn?.passkeys && passkeysSupported();
  const web = Platform.OS === 'web';
  // Text-message codes show up only once the site has an SMS number.
  const phoneOk = !!site.signIn?.phone;
  // New members choose their password here. It's saved once the emailed code is entered.
  const newPassword = !signIn && channel === 'email';

  async function run(kind: 'code' | 'password' | 'passkey', fn: () => Promise<void>) {
    setError(null); setBusy(kind);
    try { await fn(); }
    catch (e) { setError(e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong. Try again.'); }
    finally { setBusy(null); }
  }

  const send = () => {
    setPwError(null); setError(null);
    if (newPassword) {
      const problem = password ? passwordProblem(password, { email: target.trim(), siteName: site.name }) : 'Choose a password.';
      if (problem) { setPwError(problem); return; }
    }
    if (!agree) { setError('Please confirm you are 18 or older and agree to the terms.'); return; }
    return run('code', async () => {
      const r = await api.startVerification(channel, target);
      setPendingPassword(r.challengeId, newPassword ? password : null);
      router.push({ pathname: '/verify', params: { challengeId: r.challengeId, sentTo: r.sentTo, channel, devCode: r.devCode ?? '', remember: remember ? '1' : '0', signIn: signIn ? '1' : '0' } });
    });
  };

  const withPassword = () => run('password', async () => {
    const r = await api.signInWithPassword(target, password, { remember });
    const me = await keep(r.token, remember);
    afterSignIn(me);
  });

  const withPasskey = () => run('passkey', async () => {
    const o = await api.passkeyOptions();
    const response = await signPasskey(o.options);
    if (!response) return; // closed the prompt
    const r = await api.signInWithPasskey(o.ticket, response, { remember });
    const me = await keep(r.token, remember);
    afterSignIn(me);
  });

  const pw = signIn && usePassword && channel === 'email';
  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 4 }}>
        <H size={26} level={2}>{title}</H>
        <Txt sub size={15}>{pw ? 'Sign in with your email and password.' : newPassword ? 'Choose a password, then enter the 6-digit code we email you.' : 'We send a 6-digit code to confirm it is really you.'}</Txt>
      </View>
      {passkeys ? (
        <View style={{ gap: 10 }}>
          <Btn label="Sign in with Face ID or fingerprint" icon="key" size="lg" kind="secondary" busy={busy === 'passkey'} onPress={withPasskey} />
          <Txt sub size={13} center>Works once you've added a passkey in Settings. Otherwise use your email below.</Txt>
        </View>
      ) : null}
      {!pw && phoneOk ? <Segmented options={[{ value: 'email', label: 'Email' }, { value: 'phone', label: 'Phone' }]} value={channel} onChange={(v) => { setChannel(v); setError(null); }} /> : null}
      {channel === 'email' ? (
        <Field label="Email address" value={target} onChangeText={setTarget} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete={pw ? 'username' : 'email'} textContentType={pw ? 'username' : 'emailAddress'} onSubmitEditing={pw || newPassword ? undefined : send} />
      ) : (
        <Field label="Mobile number" value={target} onChangeText={setTarget} placeholder="(555) 555-0123" keyboardType="phone-pad" autoComplete="tel" onSubmitEditing={send} />
      )}
      {newPassword ? (
        <PasswordField label="Choose a password" value={password} onChange={(v) => { setPassword(v); setPwError(null); }} error={pwError} email={target.trim()} siteName={site.name} onSubmit={send} />
      ) : null}
      {pw ? (
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" textContentType="password" onSubmitEditing={withPassword} />
      ) : null}
      {!signIn ? (
        <View style={{ gap: 2 }}>
          <Check label="I am 18 or older and agree to the Terms and Privacy Policy." value={agree} onChange={setAgree} />
          <View style={{ flexDirection: 'row', gap: 16, paddingLeft: 2 }}>
            {[['terms', 'Read the Terms'], ['privacy', 'Read the Privacy Policy']].map(([slug, label]) => (
              <Pressable key={slug} accessibilityRole="link" onPress={() => router.push(`/page/${slug}`)} style={{ minHeight: 32, justifyContent: 'center' }}>
                <Txt sub size={13} style={{ textDecorationLine: 'underline' }}>{label}</Txt>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      {web ? <Check label="Keep me signed in on this device" value={remember} onChange={setRemember} /> : null}
      {web && !remember ? <Txt sub size={13} style={{ marginTop: -10 }}>On a shared computer: you'll be signed out when you close this tab, or after 12 hours.</Txt> : null}
      <ErrorText error={error} />
      {pw ? <Btn label="Sign in" size="lg" onPress={withPassword} busy={busy === 'password'} /> : <Btn label="Send my code" size="lg" onPress={send} busy={busy === 'code'} />}
      {signIn && channel === 'email' ? (
        <Btn kind="ghost" size="sm" icon={pw ? undefined : 'lock'} label={pw ? 'Email me a code instead' : 'Use my password instead'} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }}
          onPress={() => { setUsePassword(!pw); setError(null); }} />
      ) : null}
      {signIn ? (
        <View style={{ gap: 4 }}>
          <Txt sub size={14}>Had a password on the old site? It didn't carry over. Sign in with a code, then add a new password or Face ID in Settings if you like.</Txt>
          <Btn kind="ghost" size="sm" label="Can't get into your old email?" style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} onPress={() => router.push('/lost-email')} />
        </View>
      ) : null}
      <SocialSignIn />
      {!web ? (
        <Btn kind="ghost" size="sm" label={signIn ? 'New here? Create an account' : 'Already have an account? Sign in'}
          onPress={() => router.replace(signIn ? '/join' : '/join?mode=signin')} />
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Icon name="lock" size={16} color={t.sub} />
        <Txt sub size={13}>{phoneOk ? 'Your email or number is never shown to other members.' : 'Your email is never shown to other members.'}</Txt>
      </View>
    </View>
  );
}
