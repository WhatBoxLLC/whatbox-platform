// "Quick update": shown at sign-in (and whenever the app opens) when something required on the profile is missing
// or no longer valid: About me under 25 characters, no gender, birth year, location or "who you want to meet", a
// required question an admin added after they joined, or an answer that's no longer one of the choices.
// Asks only for those, and the member can't use the site until they're fixed (the server refuses too).
// Anything an admin marks Required in Owner Admin > Fields shows up here on its own.
import { ApiError, GENDERS, type CoupleMix, type Gender, type Member, type ProfilePatch } from '@whatbox/core';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../lib/session';
import { AboutField, ABOUT_SHORT_ERROR, aboutShort } from '../ui/AboutField';
import { AuthFrame } from '../ui/AuthFrame';
import { SeekingBoth } from '../ui/CoupleEditor';
import { FieldsEditor } from '../ui/FieldsEditor';
import { Btn, ChipPicker, ErrorText, Eyebrow, Field, H, Notice, Txt } from '../ui/kit';
import { LocationPicker, type PickedLocation } from '../ui/LocationPicker';

const BASICS = new Set(['about', 'gender', 'birthYear', 'location', 'seeking']);

export default function FinishProfile() {
  const { api, me, setMe, site, signedIn } = useSession();
  const gaps = me?.completion.missingRequired.filter((i) => !i.partner) ?? [];
  // an answer that's no longer a choice starts blank, so they pick again
  const [fields, setFields] = useState<Member['fields']>(() => {
    const f = { ...(me?.member.fields ?? {}) };
    for (const g of gaps) if (g.problem && !BASICS.has(g.key)) delete f[g.key];
    return f;
  });
  const [about, setAbout] = useState(me?.member.about ?? '');
  const [gender, setGender] = useState<Gender | undefined>();
  const [year, setYear] = useState('');
  const [loc, setLoc] = useState<PickedLocation | null>(null);
  const [seeking, setSeeking] = useState<Gender[]>(me?.member.seeking ?? []);
  const [seekingCouples, setSeekingCouples] = useState<CoupleMix[]>(me?.member.seekingCouples ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!signedIn || !me) return <Redirect href="/join" />;
  if (!me.member.profileComplete) return <Redirect href="/onboarding" />;
  if (!gaps.length) return <Redirect href="/discover" />;
  const keys = new Set(gaps.map((i) => i.key));
  const ask = site.fields.filter((f) => keys.has(f.key));
  const couple = me.member.kind === 'couple';
  const label = (v: Gender) => GENDERS.find((g) => g.value === v)!.label;

  async function save() {
    if (keys.has('about') && aboutShort(about)) { setError(ABOUT_SHORT_ERROR); return; }
    if (keys.has('gender') && !gender) { setError('Choose your gender.'); return; }
    if (keys.has('birthYear') && year.length !== 4) { setError('Enter your birth year.'); return; }
    if (keys.has('location') && !loc) { setError('Tell us where you live so we can show people near you.'); return; }
    if (keys.has('seeking') && !seeking.length && !seekingCouples.length) { setError('Choose who you want to meet.'); return; }
    const patch: ProfilePatch = {};
    if (ask.length) patch.fields = Object.fromEntries(ask.map((f) => [f.key, fields[f.key]]).filter(([, v]) => v !== undefined && v !== ''));
    if (keys.has('about')) patch.about = about;
    if (keys.has('gender')) patch.gender = gender;
    if (keys.has('birthYear')) patch.birthYear = Number(year);
    if (keys.has('location') && loc) patch.location = loc.input;
    if (keys.has('seeking')) { patch.seeking = seeking; if (site.couples) patch.seekingCouples = seekingCouples; }
    setBusy(true); setError(null);
    try {
      const p = await api.updateMe(patch);
      setMe(p);
      const left = p.completion.missingRequired.filter((i) => !i.partner);
      if (!left.length) router.replace('/discover');
      else setError(`Still needed: ${left.map((i) => i.label).join(', ')}.`);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); }
    finally { setBusy(false); }
  }

  const problems = gaps.filter((g) => g.problem);
  return (
    <AuthFrame back={false}>
      <View style={{ gap: 20 }}>
        <View style={{ gap: 8 }}>
          <Eyebrow>Quick update</Eyebrow>
          <H size={26}>{gaps.length === 1 && keys.has('about') ? `Tell people about ${couple ? 'you two' : 'yourself'}` : 'Your profile needs a quick update'}</H>
          <Txt sub>{site.name} needs {gaps.length === 1 ? 'this' : 'these'} on every profile. Fill {gaps.length === 1 ? 'it' : 'them'} in to carry on. Everything else stays as it was.</Txt>
        </View>
        {problems.length ? (
          <Notice tone="warn" icon="flag">{problems.map((g) => `${g.label}: ${g.problem}`).join('\n')}</Notice>
        ) : null}
        {keys.has('gender') ? (
          <ChipPicker label={couple ? 'Partner one is a' : 'I am a'} options={GENDERS.map((g) => g.label)} value={gender ? label(gender) : undefined} onChange={(v: string) => setGender(GENDERS.find((g) => g.label === v)!.value)} />
        ) : null}
        {keys.has('birthYear') ? (
          <Field label="Birth year" value={year} onChangeText={(v) => setYear(v.replace(/\D/g, '').slice(0, 4))} placeholder="1988" keyboardType="number-pad" hint="You must be 18 or older. Only your age is shown. This can't be changed later." />
        ) : null}
        {keys.has('location') ? <LocationPicker onChange={setLoc} /> : null}
        {keys.has('seeking') ? (site.couples
          ? <SeekingBoth seeking={seeking} onSeeking={setSeeking} couples={seekingCouples} onCouples={setSeekingCouples} />
          : <ChipPicker label="I want to meet" multi options={GENDERS.map((g) => g.label)} value={seeking.map(label)} onChange={(v: string[]) => setSeeking(v.map((x) => GENDERS.find((g) => g.label === x)!.value))} />
        ) : null}
        {ask.length ? <FieldsEditor fields={ask} value={fields} onChange={setFields} /> : null}
        {keys.has('about') ? <AboutField label={couple ? 'About us' : 'About me'} value={about} onChange={setAbout} note="Phone numbers, emails and links are not allowed here." /> : null}
        <ErrorText error={error} />
        <Btn label="Save and continue" size="lg" busy={busy} onPress={save} />
      </View>
    </AuthFrame>
  );
}
