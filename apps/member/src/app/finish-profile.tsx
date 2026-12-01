// Asked at sign-in when the site added a required profile question the member hasn't answered yet.
// Shows only those questions; everything else stays as it was.
import { ApiError, type Member } from '@whatbox/core';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../lib/session';
import { AuthFrame } from '../ui/AuthFrame';
import { FieldsEditor } from '../ui/FieldsEditor';
import { Btn, ErrorText, Eyebrow, H, Txt } from '../ui/kit';

export default function FinishProfile() {
  const { api, me, setMe, site, signedIn } = useSession();
  const [fields, setFields] = useState<Member['fields']>(me?.member.fields ?? {});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!signedIn || !me) return <Redirect href="/join" />;
  if (!me.member.profileComplete) return <Redirect href="/onboarding" />;
  const keys = new Set(me.completion.missingRequired.filter((i) => !i.partner).map((i) => i.key));
  if (!keys.size) return <Redirect href="/discover" />;
  const ask = site.fields.filter((f) => keys.has(f.key));

  async function save() {
    setBusy(true); setError(null);
    try {
      const p = await api.updateMe({ fields: Object.fromEntries(ask.map((f) => [f.key, fields[f.key]]).filter(([, v]) => v !== undefined && v !== '')) });
      setMe(p);
      if (!p.completion.missingRequired.some((i) => !i.partner)) router.replace('/discover');
      else setError('Please answer each question to continue.');
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); }
    finally { setBusy(false); }
  }

  return (
    <AuthFrame back={false}>
      <View style={{ gap: 20 }}>
        <View style={{ gap: 8 }}>
          <Eyebrow>Quick update</Eyebrow>
          <H size={26}>{ask.length === 1 ? 'One new question' : 'A few new questions'}</H>
          <Txt sub>{site.name} added {ask.length === 1 ? 'a question' : 'some questions'} to profiles. Answer {ask.length === 1 ? 'it' : 'them'} to carry on.</Txt>
        </View>
        <FieldsEditor fields={ask} value={fields} onChange={setFields} />
        <ErrorText error={error} />
        <Btn label="Save and continue" size="lg" busy={busy} onPress={save} />
      </View>
    </AuthFrame>
  );
}
