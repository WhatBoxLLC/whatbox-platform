// "See translation" under text written in a language the reader doesn't read (language.ts in core).
// Tapping swaps what this reader sees; the member's own words never change. Tap again for the original.
import { ApiError, type Translation } from '@whatbox/core';
import { type ReactNode, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Txt, useTheme } from './kit';

export function Translatable({ text, lang, load, children, color, align = 'left' }: {
  text: string;
  /** Set by the server when the text is in a language the reader doesn't read. No link without it. */
  lang?: string;
  load: () => Promise<Translation>;
  children: (shown: string) => ReactNode;
  color?: string;
  align?: 'left' | 'right';
}) {
  const t = useTheme();
  const [tr, setTr] = useState<Translation | null>(null);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!lang) return <>{children(text)}</>;

  const toggle = async () => {
    setError(null);
    if (on) { setOn(false); return; }
    if (tr) { setOn(true); return; }
    setBusy(true);
    try { setTr(await load()); setOn(true); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Translation is not available right now.'); }
    finally { setBusy(false); }
  };
  const same = !!tr && tr.from === tr.to;
  const linkColor = color ?? t.accent;
  return (
    <>
      {children(on && tr ? tr.text : text)}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', alignSelf: align === 'right' ? 'flex-end' : 'flex-start', marginTop: 4 }}>
        <Pressable accessibilityRole="button" onPress={toggle} disabled={busy} hitSlop={6}>
          <Txt size={13} bold color={linkColor} style={{ textDecorationLine: 'underline' }}>
            {busy ? 'Translating…' : on ? 'See original' : 'See translation'}
          </Txt>
        </Pressable>
        {on && tr ? (
          <Txt size={12} sub color={color}>
            {same ? `Already in ${tr.toName}` : `Translated from ${tr.fromName} by Microsoft Translator`}
          </Txt>
        ) : null}
      </View>
      {error ? <Txt size={12} color="#B3261E">{error}</Txt> : null}
    </>
  );
}
