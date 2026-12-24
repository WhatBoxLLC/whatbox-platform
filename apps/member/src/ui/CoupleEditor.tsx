// Couple sites (SwingAndScore): single or couple, the second person's details, and who to meet,
// singles and couples. Other sites never show any of this.
import { COUPLE_MIXES, GENDERS, type CoupleMix, type Gender, type Member, type Partner, type ProfileFieldDef } from '@whatbox/core';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { FieldsEditor } from './FieldsEditor';
import { ChipPicker, Field, H, Txt } from './kit';

export interface PartnerDraft { name: string; gender?: Gender; year: string; fields: Member['fields'] }
export const partnerDraft = (p?: Partner): PartnerDraft => ({ name: p?.name ?? '', gender: p?.gender, year: p ? String(p.birthYear) : '', fields: { ...p?.fields } });
export const partnerPatch = (d: PartnerDraft) => ({
  name: d.name, gender: d.gender, birthYear: Number(d.year),
  // a cleared answer goes along as undefined, so it's removed from the profile
  fields: Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, v === '' ? undefined : v])) as Member['fields'],
});

const glabel = (v: Gender) => GENDERS.find((g) => g.value === v)!.label;

/** "Just me" (the default) or "A couple". */
export function KindPicker({ kind, onKind }: { kind: 'single' | 'couple'; onKind: (k: 'single' | 'couple') => void }) {
  return <ChipPicker label="This profile is for" options={['Just me', 'A couple']} value={kind === 'couple' ? 'A couple' : 'Just me'} onChange={(v: string) => onKind(v === 'A couple' ? 'couple' : 'single')} />;
}

/** The second person on a couple profile: name, birth year and gender. */
export function PartnerBasics({ partner, onPartner, yearLocked }: { partner: PartnerDraft; onPartner: (p: PartnerDraft) => void; yearLocked?: boolean }) {
  return (
    <View style={{ gap: 16 }}>
      <H size={20} level={2}>Partner two</H>
      <Field label="First name or nickname (optional)" value={partner.name} onChangeText={(v) => onPartner({ ...partner, name: v })} maxLength={24} />
      {yearLocked ? (
        <View style={{ gap: 4 }}>
          <Txt bold size={14}>Birth year</Txt>
          <Txt size={16}>{partner.year}</Txt>
        </View>
      ) : <Field label="Birth year" value={partner.year} onChangeText={(v) => onPartner({ ...partner, year: v.replace(/\D/g, '').slice(0, 4) })} placeholder="1988" keyboardType="number-pad" hint="Both of you must be 18 or older. This can't be changed later." />}
      <ChipPicker label="Partner two is a" options={GENDERS.map((g) => g.label)} value={partner.gender ? glabel(partner.gender) : undefined}
        onChange={(v: string) => onPartner({ ...partner, gender: GENDERS.find((g) => g.label === v)!.value })} />
    </View>
  );
}

/** Both of the above, for the profile editor. */
export function CoupleBasics({ kind, onKind, partner, onPartner, yearLocked }: {
  kind: 'single' | 'couple'; onKind: (k: 'single' | 'couple') => void; partner: PartnerDraft; onPartner: (p: PartnerDraft) => void; yearLocked?: boolean;
}) {
  return (
    <View style={{ gap: 16 }}>
      <KindPicker kind={kind} onKind={onKind} />
      {kind === 'couple' ? <PartnerBasics partner={partner} onPartner={onPartner} yearLocked={yearLocked} /> : null}
    </View>
  );
}

/** Who to meet on a couple site: couples by combination, and singles by gender. */
export function SeekingBoth({ seeking, onSeeking, couples, onCouples }: {
  seeking: Gender[]; onSeeking: (g: Gender[]) => void; couples: CoupleMix[]; onCouples: (c: CoupleMix[]) => void;
}) {
  const single = (v: Gender) => `Single ${GENDERS.find((g) => g.value === v)!.plural.replace(/^(Women|Men)$/, (x) => x.toLowerCase())}`;
  return (
    <View style={{ gap: 16 }}>
      <ChipPicker label="Couples" multi options={COUPLE_MIXES.map((c) => c.label)} value={couples.map((c) => COUPLE_MIXES.find((x) => x.value === c)!.label)}
        onChange={(ls: string[]) => onCouples(ls.map((l) => COUPLE_MIXES.find((x) => x.label === l)!.value))} />
      <ChipPicker label="Singles" multi options={GENDERS.map((g) => single(g.value))} value={seeking.map(single)}
        onChange={(ls: string[]) => onSeeking(ls.map((l) => GENDERS.find((g) => single(g.value) === l)!.value))} />
      <Txt sub size={13} style={{ marginTop: -8 }}>Pick all that apply, at least one.</Txt>
    </View>
  );
}

/** Profile fields: shared ones once, then per-person ones for each partner (or just once for a single). */
export function CoupleFields({ fields, value, onChange, kind, partner, onPartner, after }: {
  fields: ProfileFieldDef[]; value: Member['fields']; onChange: (v: Member['fields']) => void;
  kind: 'single' | 'couple'; partner: PartnerDraft; onPartner: (p: PartnerDraft) => void;
  /** Extra controls under a question; shown once (partner one or the shared part), as they cover the whole profile. */
  after?: Partial<Record<string, ReactNode>>;
}) {
  if (kind !== 'couple') return <FieldsEditor fields={fields} value={value} onChange={onChange} after={after} />;
  const each = fields.filter((f) => f.perPerson), shared = fields.filter((f) => !f.perPerson);
  return (
    <View style={{ gap: 20 }}>
      <H size={18} level={2}>Partner one</H>
      <FieldsEditor fields={each} value={value} onChange={onChange} after={after} />
      <H size={18} level={2}>{partner.name.trim() || 'Partner two'}</H>
      <FieldsEditor fields={each} value={partner.fields} onChange={(f) => onPartner({ ...partner, fields: f })} />
      <H size={18} level={2}>About you both</H>
      <FieldsEditor fields={shared} value={value} onChange={onChange} after={after} />
    </View>
  );
}
