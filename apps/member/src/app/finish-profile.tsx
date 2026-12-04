// Asked at sign-in when the site added a required profile question the member hasn't answered yet, or their
// About me is missing or too short (required on every site). Shows only those; everything else stays as it was.
import { ApiError, type Member } from '@whatbox/core';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../lib/session';
import { AuthFrame } from '../ui/AuthFrame';
import { FieldsEditor } from '../ui/FieldsEditor';
import { Btn, ErrorText, Eyebrow, H, Txt } from '../ui/kit';
import { AboutField, ABOUT_SHORT_ERROR, aboutShort } from '../ui/AboutField';

export default function FinishProfile() {
  const { api, me, setMe, site, signedIn } = useSession();
  const [fields, setFields] = useState<Member['fields']>(me?.member.fields ?? {});
  const [about, setAbout] = useState(me?.member.about ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!signedIn || !me) return <Redirect href="/join" />;
  if (!me.member.profileComplete) return <Redirect href="/onboarding" />;
  const keys = new Set(me.completion.missingRequired.filter((i) => !i.partner).map((i) => i.key));
  if (!keys.size) return <Redirect href="/discover" />;
  const ask = site.fields.filter((f) => keys.has(f.key));
  const askAbout = keys.has('about');
  const couple = me.member.kind === 'couple';
  const n = ask.length + (askAbout ? 1 : 0);

  async function save() {
    if (askAbout && aboutShort(about)) { setError(ABOUT_SHORT_ERROR); return; }
    setBusy(true); setError(null);
    try {
      const answers = Object.fromEntries(ask.map((f) => [f.key, fields[f.key]]).filter(([, v]) => v !== undefined && v !== ''));
      const p = await api.updateMe({ ...(ask.length ? { fields: answers } : {}), ...(askAbout ? { about } : {}) });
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
          <H size={26}>{askAbout && !ask.length ? `Tell people about ${couple ? 'you two' : 'yourself'}` : n === 1 ? 'One new question' : 'A few new questions'}</H>
          <Txt sub>{askAbout ? `Every ${site.name} profile now needs a short About ${couple ? 'us' : 'me'}. ` : ''}{ask.length ? `${site.name} added ${ask.length === 1 ? 'a question' : 'some questions'} to profiles. ` : ''}Fill {n === 1 ? 'it' : 'them'} in to carry on.</Txt>
        </View>
        {ask.length ? <FieldsEditor fields={ask} value={fields} onChange={setFields} /> : null}
        {askAbout ? <AboutField label={couple ? 'About us' : 'About me'} value={about} onChange={setAbout} note="Phone numbers, emails and links are not allowed here." /> : null}
        <ErrorText error={error} />
        <Btn label="Save and continue" size="lg" busy={busy} onPress={save} />
      </View>
    </AuthFrame>
  );
}
