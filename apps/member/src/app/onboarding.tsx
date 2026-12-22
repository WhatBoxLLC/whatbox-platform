import { ApiError, GENDERS, INCOME_KEY, type CoupleMix, type Gender, type Member } from '@whatbox/core';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { takeReturnTo } from '../lib/after-sign-in';
import { trackSignUpDone } from '../lib/meta-pixel';
import { trackRedditSignUpDone } from '../lib/reddit-pixel';
import { IS_PREVIEW } from '../lib/backend';
import { useSession } from '../lib/session';
import { AuthFrame } from '../ui/AuthFrame';
import { CoupleFields, KindPicker, PartnerBasics, partnerDraft, partnerPatch, SeekingBoth, type PartnerDraft } from '../ui/CoupleEditor';
import { FieldsEditor } from '../ui/FieldsEditor';
import { IncomeToggle } from '../ui/IncomeToggle';
import { Btn, ChipPicker, ErrorText, Eyebrow, Field, H, Notice, Txt } from '../ui/kit';
import { PhotoManager } from '../ui/PhotoManager';
import { LocationPicker, type PickedLocation } from '../ui/LocationPicker';
import { AboutField, ABOUT_SHORT_ERROR, aboutShort } from '../ui/AboutField';
import { deviceLanguage, LanguagePicker } from '../ui/LanguagePicker';

const DISTANCES: { label: string; value: number | null }[] = [
  { label: '10 mi / 15 km', value: 10 }, { label: '25 mi / 40 km', value: 25 }, { label: '50 mi / 80 km', value: 50 }, { label: '100 mi / 160 km', value: 100 }, { label: 'Anywhere', value: null },
];
// A sensible starting range around the member's own age.
function defaultAges(year: string): [number, number] {
  const age = new Date().getFullYear() - Number(year);
  if (!year || !(age >= 18 && age < 100)) return [25, 50];
  return [Math.max(18, age - 10), Math.min(99, age + 10)];
}

export default function Onboarding() {
  const { api, me, setMe, site, signedIn } = useSession();
  const [step, setStep] = useState(2);
  const [name, setName] = useState(me?.member.displayName ?? '');
  const [year, setYear] = useState('');
  const [gender, setGender] = useState<Gender | undefined>();
  const [seeking, setSeeking] = useState<Gender[]>([]);
  const [loc, setLoc] = useState<PickedLocation | null>(null);
  const [ageMin, setAgeMin] = useState('');
  const [ageMax, setAgeMax] = useState('');
  const [miles, setMiles] = useState<number | null>(50);
  const [languages, setLanguages] = useState<string[]>(() => me?.member.languages?.length ? me.member.languages : [deviceLanguage()]);
  const [fields, setFields] = useState<Member['fields']>(me?.member.fields ?? {});
  const [about, setAbout] = useState(me?.member.about ?? '');
  const [showIncome, setShowIncome] = useState(!!me?.member.showIncome);
  // Couple sites only
  const [kind, setKind] = useState<'single' | 'couple'>(me?.member.kind ?? 'single');
  const [partner, setPartner] = useState<PartnerDraft>(partnerDraft(me?.member.partner));
  const [seekingCouples, setSeekingCouples] = useState<CoupleMix[]>(me?.member.seekingCouples ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!signedIn || !me) return <Redirect href="/join" />;

  async function save(next: number, patch: Parameters<typeof api.updateMe>[0]) {
    setBusy(true); setError(null);
    try {
      const wasComplete = me!.member.profileComplete;
      const updated = await api.updateMe(patch);
      setMe(updated); setStep(next);
      if (!wasComplete && updated.member.profileComplete) { trackSignUpDone(site, api.siteKey); trackRedditSignUpDone(site, api.siteKey); }
    }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); }
    finally { setBusy(false); }
  }

  // Required questions left blank. Without this, sign-up looked finished but started over at step 2.
  const blank = (v: unknown) => v === undefined || v === '' || (Array.isArray(v) && !v.length);
  const isCouple = !!site.couples && kind === 'couple';
  const unanswered = site.fields.filter((f) => f.required && (blank(fields[f.key]) || (isCouple && f.perPerson && blank(partner.fields[f.key])))).map((f) => f.label);

  const label = (v: Gender) => GENDERS.find((g) => g.value === v)!.label;

  const incomeToggle = <IncomeToggle fields={site.fields} value={showIncome} onChange={setShowIncome} />;
  return (
    <AuthFrame step={step} back={false}>
      {step === 2 ? (
        <View style={{ gap: 20 }}>
          <View style={{ gap: 8 }}>
            <Eyebrow>Step 2 of 4</Eyebrow>
            <H size={32}>The basics</H>
            <Txt sub>Only your display name, {site.couples ? 'ages' : 'age'} and city appear on your card.</Txt>
          </View>
          {site.couples ? <KindPicker kind={kind} onKind={setKind} /> : null}
          {site.couples && kind === 'couple' ? <H size={20} level={2}>Partner one</H> : null}
          <Field label={site.couples && kind === 'couple' ? 'Display name for you both' : 'Display name'} value={name} onChangeText={setName} placeholder="A nickname, not your full name" maxLength={24} hint="This can't be changed later." />
          <Field label="Birth year" value={year} onChangeText={(v) => setYear(v.replace(/\D/g, '').slice(0, 4))} placeholder="1988" keyboardType="number-pad" hint="You must be 18 or older. Only your age is shown. This can't be changed later." />
          <Notice tone="warn" icon="flag">Check your display name and birth year before you continue. You can't change them later.</Notice>
          <ChipPicker label={site.couples && kind === 'couple' ? 'Partner one is a' : 'I am a'} options={GENDERS.map((g) => g.label)} value={gender ? label(gender) : undefined} onChange={(v: string) => setGender(GENDERS.find((g) => g.label === v)!.value)} />
          {site.couples ? (
            <>
              {kind === 'couple' ? <PartnerBasics partner={partner} onPartner={setPartner} /> : null}
              <H size={20} level={2}>{kind === 'couple' ? 'We want to meet' : 'I want to meet'}</H>
              <SeekingBoth seeking={seeking} onSeeking={setSeeking} couples={seekingCouples} onCouples={setSeekingCouples} />
            </>
          ) : (
            <>
              <ChipPicker label="I want to meet" multi options={GENDERS.map((g) => g.label)} value={seeking.map(label)} onChange={(v: string[]) => setSeeking(v.map((x) => GENDERS.find((g) => g.label === x)!.value))} />
              <Txt sub size={13} style={{ marginTop: -8 }}>Pick all that apply.</Txt>
            </>
          )}
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}><Field label="Ages from" value={ageMin} onChangeText={(v) => setAgeMin(v.replace(/\D/g, '').slice(0, 2))} placeholder={String(defaultAges(year)[0])} keyboardType="number-pad" /></View>
            <View style={{ flex: 1 }}><Field label="to" value={ageMax} onChangeText={(v) => setAgeMax(v.replace(/\D/g, '').slice(0, 2))} placeholder={String(defaultAges(year)[1])} keyboardType="number-pad" /></View>
          </View>
          <LocationPicker onChange={setLoc} />
          <ChipPicker label="How far away?" options={DISTANCES.map((d) => d.label)} value={DISTANCES.find((d) => d.value === miles)?.label} onChange={(l: string) => setMiles(DISTANCES.find((d) => d.label === l)!.value)} />
          <Txt sub size={13} style={{ marginTop: -8 }}>Browse and Discover start from these choices. You can change them any time.</Txt>
          <LanguagePicker value={languages} onChange={setLanguages} />
          <ErrorText error={error} />
          <Btn label="Continue" size="lg" busy={busy} onPress={() => {
            if (!gender || !(seeking.length || (site.couples && seekingCouples.length))) { setError('Choose who you are and who you want to meet.'); return; }
            if (site.couples && kind === 'couple' && (!partner.gender || !partner.year)) { setError("Add partner two's birth year and gender."); return; }
            if (!loc) { setError('Tell us where you live so we can show people near you.'); return; }
            const [dMin, dMax] = defaultAges(year);
            const couple = site.couples ? { kind, seekingCouples, ...(kind === 'couple' ? { partner: partnerPatch(partner) } : {}) } : {};
            save(3, { displayName: name, birthYear: Number(year), gender, seeking, ...couple, location: loc.input, ageMin: Number(ageMin) || dMin, ageMax: Number(ageMax) || dMax, maxMiles: miles, languages });
          }} />
        </View>
      ) : null}

      {step === 3 ? (
        <View style={{ gap: 20 }}>
          <View style={{ gap: 8 }}>
            <Eyebrow>Step 3 of 4</Eyebrow>
            <H size={32}>{site.couples && kind === 'couple' ? 'About you two' : 'About you'}</H>
            <Txt sub>{site.fields.some((f) => f.required) ? 'About me and the questions marked required need an answer.' : 'About me is required.'} The rest is up to you, and you can change it all later.</Txt>
          </View>
          {site.couples ? <CoupleFields fields={site.fields} value={fields} onChange={setFields} kind={kind} partner={partner} onPartner={setPartner} after={{ [INCOME_KEY]: incomeToggle }} /> : <FieldsEditor fields={site.fields} value={fields} onChange={setFields} after={{ [INCOME_KEY]: incomeToggle }} />}
          <AboutField label={site.couples && kind === 'couple' ? 'About us' : 'About me'} value={about} onChange={setAbout} note="Phone numbers, emails and links are not allowed here." />
          <ErrorText error={error} />
          <Btn label="Continue" size="lg" busy={busy} onPress={() => unanswered.length ? setError(`Still needed: ${unanswered.join(', ')}.`) : aboutShort(about) ? setError(ABOUT_SHORT_ERROR) : save(4, { fields, about, showIncome, ...(site.couples && kind === 'couple' ? { partner: partnerPatch(partner) } : {}) })} />
        </View>
      ) : null}

      {step === 4 ? (
        <View style={{ gap: 20 }}>
          <View style={{ gap: 8 }}>
            <Eyebrow>Step 4 of 4</Eyebrow>
            <H size={32}>Add photos</H>
            <Txt sub>Optional, but profiles with a main photo get far more replies.</Txt>
          </View>
          <PhotoManager only={['main', 'public']} />
          <Notice>New photos are reviewed by the {site.name} team. You can add private photos from your profile later.</Notice>
          <Btn label={me.photos.length ? 'Start discovering' : 'Skip for now'} size="lg" onPress={() => router.replace(takeReturnTo() as never)} />
        </View>
      ) : null}
    </AuthFrame>
  );
}
