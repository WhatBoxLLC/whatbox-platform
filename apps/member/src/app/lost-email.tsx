// "I can't get into my old email": sign-in is by emailed code, so a member whose old address is gone
// asks to move their account to a new one. They confirm the new address with a code, describe the
// profile, and an admin checks it and moves the account. The answer is the same whether or not the
// old address has an account, so this can't be used to find out who is a member.
import { ApiError } from '@whatbox/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../lib/session';
import { AuthFrame } from '../ui/AuthFrame';
import { Btn, ErrorText, Field, H, Notice, Txt } from '../ui/kit';

export default function LostEmail() {
  const { api, site } = useSession();
  const [oldEmail, setOldEmail] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [details, setDetails] = useState('');
  const [challenge, setChallenge] = useState<{ id: string; sentTo: string; devCode?: string } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(e instanceof ApiError ? e.message : 'Something went wrong. Try again.'); } finally { setBusy(false); }
  };
  if (sent) {
    return (
      <AuthFrame>
        <View style={{ gap: 16 }}>
          <H size={30}>Request sent</H>
          <Notice tone="success" icon="check">{`Thanks. The ${site.name} team will check the details, usually within a day or two. If they match an account, it will be moved to your new email and we'll send a note there. Then sign in with your new email.`}</Notice>
          <Btn kind="secondary" label="Back to sign in" style={{ alignSelf: 'flex-start' }} onPress={() => router.replace({ pathname: '/join', params: { mode: 'signin' } })} />
        </View>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame>
      <View style={{ gap: 14 }}>
        <H size={30}>Can't get into your old email?</H>
        <Txt sub>{`${site.name} doesn't use passwords anymore: you sign in with a code we email you. If you no longer have the email address on your account, we can move your profile to a new one.`}</Txt>
        <Field label="The email on your old account" value={oldEmail} onChangeText={setOldEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Field label="Your new email" value={newEmail} onChangeText={(v) => { setNewEmail(v); setChallenge(null); }} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Field label="Help us find your profile" value={details} onChangeText={setDetails} multiline
          hint="The name on your profile, your city, roughly when you joined, anything else you remember. Don't include passwords." />
        {!challenge ? (
          <Btn label="Send a code to my new email" busy={busy} onPress={() => run(async () => {
            const r = await api.startVerification('email', newEmail);
            setChallenge({ id: r.challengeId, sentTo: r.sentTo, devCode: r.devCode });
          })} />
        ) : (
          <>
            <Txt sub size={15}>We sent a 6-digit code to <Txt bold size={15}>{challenge.sentTo}</Txt>. It shows you own the new address.</Txt>
            {challenge.devCode ? <Notice tone="warn">{`Prototype: your code is ${challenge.devCode}.`}</Notice> : null}
            <Field label="Code" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" />
            <Btn label="Send my request" busy={busy} onPress={() => run(async () => {
              await api.requestEmailChange({ challengeId: challenge.id, code, oldEmail, details });
              setSent(true);
            })} />
          </>
        )}
        <ErrorText error={error} />
        <Btn kind="ghost" label="Back to sign in" style={{ alignSelf: 'flex-start' }} onPress={() => router.back()} />
      </View>
    </AuthFrame>
  );
}
