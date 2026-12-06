// Which languages a member reads: a main one and an optional second. Text in neither gets "See translation",
// translated into the main one.
import { LANGUAGES, languageFromLocale } from '@whatbox/core';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ChipPicker, Txt, useTheme } from './kit';

const COMMON = ['en', 'es', 'fr', 'de', 'pt', 'it', 'zh', 'ar', 'hi', 'tl'];
const label = (code: string) => {
  const l = LANGUAGES.find((x) => x.code === code);
  return !l ? code : l.native === l.name ? l.name : `${l.name} (${l.native})`;
};
const NONE = 'No second language';

/** The device's language, as a starting choice at sign-up. */
export function deviceLanguage(): string {
  try { return languageFromLocale(Intl.DateTimeFormat().resolvedOptions().locale); } catch { return 'en'; }
}

export function LanguagePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const t = useTheme();
  const [more, setMore] = useState(() => value.some((c) => !COMMON.includes(c)));
  const [main = 'en', second] = value;
  const shown = (pick?: string) => {
    const codes = more ? LANGUAGES.map((l) => l.code) : COMMON;
    return pick && !codes.includes(pick) ? [...codes, pick] : codes;
  };
  return (
    <View style={{ gap: 14 }}>
      <ChipPicker label="Language you read best" options={shown(main).map(label)} value={label(main)}
        onChange={(l: string) => { const c = LANGUAGES.find((x) => label(x.code) === l)!.code; onChange(c === second ? [c] : [c, ...(second ? [second] : [])]); }} />
      <ChipPicker label="Another language you read (optional)" options={[NONE, ...shown(second).filter((c) => c !== main).map(label)]} value={second ? label(second) : NONE}
        onChange={(l: string) => { const c = LANGUAGES.find((x) => label(x.code) === l)?.code; onChange(c ? [main, c] : [main]); }} />
      <Pressable accessibilityRole="button" onPress={() => setMore(!more)} hitSlop={6} style={{ alignSelf: 'flex-start' }}>
        <Txt size={14} bold color={t.accent}>{more ? 'Fewer languages' : 'More languages'}</Txt>
      </Pressable>
      <Txt sub size={13} style={{ marginTop: -6 }}>Profiles and messages written in another language get a "See translation" link, translated into your first choice. Only you see the translation.</Txt>
    </View>
  );
}
