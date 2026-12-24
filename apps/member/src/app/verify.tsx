import { ApiError, type MyProfile } from '@whatbox/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { afterCodeSignIn } from '../lib/after-sign-in';
import { clearSignupSource, signupSource } from '../lib/signup-source';
import { pendingPassword, setPendingPassword } from '../lib/pending-password';
import { useSession } from '../lib/session';
import { AuthFrame } from '../ui/AuthFrame';
import { Btn, ErrorText, Eyebrow, fonts, H, Notice, Txt, useTheme } from '../ui/kit';

export default function Verify() {
  const params = useLocalSearchParams<{ challengeId: string; sentTo: string; channel: string; devCode?: string; remember?: string; signIn?: string }>();
  const remember = params.remember !== '0';
  const signingIn = params.signIn === '1'; // came from Sign in: no "Step 1 of 4" or display-name note
  const { api, signIn } = useSession();
  const t = useTheme();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState(params.challengeId);
  const [devCode, setDevCode] = useState(params.devCode);
  const [wait, setWait] = useState(45);
  const input = useRef<any>(null);
  const [kept, setKept] = useState<{ me: MyProfile | null } | null>(null); // joined with an email that already has a password

  useEffect(() => {
    const id = setInterval(() => setWait((w) => (w > 0 ? w - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, []);

  // If the email can't be delivered (a typo, a full mailbox), say so instead of leaving them waiting.
  const [undelivered, setUndelivered] = useState<string | null>(null);
  useEffect(() => {
    if (!challenge) return;
    let stop = false, timer: ReturnType<typeof setTimeout>, n = 0;
    const check = async () => {
      const s = await api.codeStatus(challenge).catch(() => null);
      if (stop) return;
      if (s?.problem) { setUndelivered(s.problem); return; }
      if (s?.state === 'delivered' || ++n >= 40) return; // about 11 minutes: some mail servers take 5 or more to refuse
      timer = setTimeout(check, n < 8 ? 5000 : 20000);
    };
    timer = setTimeout(check, 4000);
    return () => { stop = true; clearTimeout(timer); };
  }, [api, challenge]);

  async function submit(value = code) {
    if (value.length !== 6) { setError('Enter all 6 digits.'); return; }
    setBusy(true); setError(null);
    try {
      const r = await api.verify(challenge!, value, { remember, source: signupSource(), password: signingIn ? undefined : pendingPassword(challenge!) });
      clearSignupSource();
      setPendingPassword(challenge!, null);
      const me = await signIn(r.token, remember);
      if (r.password === 'kept') { setKept({ me }); return; }
      await afterCodeSignIn(api, me);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
      setCode('');
    } finally { setBusy(false); }
  }

  if (!params.challengeId) {
    return <AuthFrame><Txt>Start from the join page.</Txt></AuthFrame>;
  }

  if (kept) {
    return (
      <AuthFrame back={false}>
        <View style={{ gap: 20 }}>
          <H size={30}>Welcome back</H>
          <Notice tone="info" icon="lock" title="Your password hasn't changed">You already have an account with this email, so we signed you in to it. It still uses the password you set before. You can change it in Settings.</Notice>
          <Btn label="Continue" size="lg" onPress={() => afterCodeSignIn(api, kept.me)} />
        </View>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame step={signingIn ? undefined : 1}>
      <View style={{ gap: 10 }}>
        {signingIn ? null : <Eyebrow>Step 1 of 4</Eyebrow>}
        <H size={32}>Enter your code</H>
        <Txt sub>We sent a 6-digit code to <Txt bold>{params.sentTo}</Txt>. It expires in 10 minutes.</Txt>
      </View>
      {devCode ? (
        <View style={{ marginTop: 18 }}>
          <Notice tone="warn" title="Prototype: nothing was really sent">{`Your code is ${devCode}. In the real build it arrives by ${params.channel === 'phone' ? 'text message' : 'email'} through Azure Communication Services.`}</Notice>
        </View>
      ) : null}
      {undelivered ? (
        <View style={{ marginTop: 18, gap: 10 }} accessibilityLiveRegion="polite">
          <Notice tone="warn" title="We couldn't deliver your code">{undelivered}</Notice>
          <Btn kind="secondary" label="Change my email address" style={{ alignSelf: 'flex-start' }} onPress={() => router.back()} />
        </View>
      ) : null}
      <Pressable onPress={() => input.current?.focus()} style={{ marginTop: 24 }} accessibilityLabel="Verification code">
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={{ flex: 1, height: 60, borderRadius: 12, borderWidth: 2, borderColor: i < code.length || i === code.length ? t.accent : '#CFC7BB', backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' }}>
              <Txt bold size={26}>{code[i] ?? ''}</Txt>
            </View>
          ))}
        </View>
        <TextInput
          ref={input}
          value={code}
          autoFocus
          onChangeText={(v) => {
            const d = v.replace(/\D/g, '').slice(0, 6);
            setCode(d);
            if (d.length === 6) submit(d);
          }}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={6}
          accessibilityLabel="Verification code"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 60, opacity: 0.01, fontFamily: fonts(t).body } as any}
        />
      </Pressable>
      <ErrorText error={error} />
      <View style={{ marginTop: 20, gap: 8 }}>
        <Txt sub size={15}>
          Didn't get it?{' '}
          {wait > 0 ? <Txt size={15} sub>Resend in 0:{String(wait).padStart(2, '0')}</Txt> : null}
        </Txt>
        {wait === 0 && !undelivered && params.channel !== 'phone' ? (
          <Txt sub size={15}>Check your spam or junk folder, and that the address above is spelled right.</Txt>
        ) : null}
        {wait === 0 ? (
          <Btn kind="ghost" size="sm" label="Resend code" style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} onPress={() => router.back()} />
        ) : null}
      </View>
      <View style={{ flexGrow: 1, minHeight: 32 }} />
      <View style={{ gap: 18 }}>
        {signingIn ? null : <Notice>Next you'll pick a display name. Use a nickname, not your full name. You can't browse until you're verified.</Notice>}
        <Btn label={signingIn ? 'Sign in' : 'Verify and continue'} size="lg" onPress={() => submit()} busy={busy} />
      </View>
    </AuthFrame>
  );
}
