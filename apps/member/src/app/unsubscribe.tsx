// Linked from the footer of every announcement email. No sign-in needed: the link is signed.
// Asks before unsubscribing, so a mail scanner that opens links doesn't do it for the member.
import { ApiError } from '@whatbox/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../lib/session';
import { AuthFrame } from '../ui/AuthFrame';
import { Btn, ErrorText, H, Notice, Txt } from '../ui/kit';

export default function Unsubscribe() {
  const { m, t } = useLocalSearchParams<{ m?: string; t?: string }>();
  const { api, site } = useSession();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <AuthFrame>
      <View style={{ gap: 16 }}>
        <H size={30}>{done ? 'You\'re unsubscribed' : 'Unsubscribe from emails'}</H>
        {done ? (
          <Notice tone="success" icon="check">{`You won't get news or announcement emails from ${site.name} anymore. Sign-in codes still arrive when you ask for one. You can turn emails back on under Settings.`}</Notice>
        ) : (
          <>
            <Txt sub>{`Stop news and announcement emails from ${site.name}? Your account stays as it is, and sign-in codes still arrive when you ask for one.`}</Txt>
            <ErrorText error={error} />
            <Btn label="Unsubscribe" size="lg" busy={busy} disabled={!m || !t} onPress={async () => {
              setBusy(true); setError(null);
              try { await api.unsubscribe(String(m), String(t)); setDone(true); }
              catch (e) { setError(e instanceof ApiError ? e.message : 'That did not work. Try again.'); }
              finally { setBusy(false); }
            }} />
          </>
        )}
        <Btn kind="ghost" label={`Go to ${site.name}`} style={{ alignSelf: 'flex-start' }} onPress={() => router.replace('/')} />
      </View>
    </AuthFrame>
  );
}
