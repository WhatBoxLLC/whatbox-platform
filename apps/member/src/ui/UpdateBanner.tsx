// "A new version is available" strip at the top of the member web app and Owner Admin. It appears
// when a newer build has been deployed (see packages/core/src/update-check.ts) and never reloads on
// its own: the person taps Reload when it suits them, or Later to hide it until the next update.
// If they have typed something that isn't sent or saved, Reload asks first.
// Web only. The phone apps update through their stores.
import { trackTyping, watchForUpdates, type TypingTracker } from '@whatbox/core';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { fonts, Icon, useTheme } from './kit';

const BUILD = process.env.EXPO_PUBLIC_BUILD_ID || '';
const LATER_KEY = 'whatbox.update-later';

function laterFor(): string {
  try { return window.sessionStorage.getItem(LATER_KEY) || ''; } catch { return ''; }
}

export function UpdateBanner() {
  const t = useTheme();
  const [deployed, setDeployed] = useState('');
  const [confirm, setConfirm] = useState(false);
  const typing = useRef<TypingTracker | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || !BUILD) return;
    typing.current = trackTyping();
    const stop = watchForUpdates({ current: BUILD, onUpdate: (v) => { if (v !== laterFor()) setDeployed(v); } });
    return () => { stop(); typing.current?.stop(); };
  }, []);

  if (!deployed) return null;
  const reload = () => {
    if (!confirm && typing.current?.hasUnsavedTyping()) { setConfirm(true); return; }
    window.location.reload();
  };
  const later = () => {
    try { window.sessionStorage.setItem(LATER_KEY, deployed); } catch {}
    setDeployed('');
    setConfirm(false);
  };
  const f = fonts(t);
  const btn = (label: string, onPress: () => void, primary: boolean) => (
    <Pressable
      role="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }: any) => ({
        minHeight: 36, paddingHorizontal: 14, borderRadius: Math.min(t.radius, 18), justifyContent: 'center',
        backgroundColor: primary ? t.accent : 'transparent', borderWidth: 1.5, borderColor: primary ? t.accent : t.line, opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ fontFamily: f.body, fontSize: 14, fontWeight: '700', color: primary ? '#FFFFFF' : t.ink }}>{label}</Text>
    </Pressable>
  );

  return (
    <View
      role="status" aria-live="polite"
      style={{ backgroundColor: t.accentSoft, borderBottomWidth: 1, borderColor: t.line, paddingHorizontal: 16, paddingVertical: 8 }}
    >
      <View style={{ maxWidth: 1200, width: '100%', alignSelf: 'center', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexGrow: 1, flexShrink: 1, flexBasis: 220 }}>
          <Icon name="refresh" size={18} color={t.accent} />
          <Text style={{ fontFamily: f.body, fontSize: 15, color: t.ink, flexShrink: 1 }}>
            {confirm ? 'You have typing that isn’t sent or saved. Reloading will clear it.' : 'A new version of this site is available.'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginLeft: 'auto' }}>
          {btn(confirm ? 'Keep typing' : 'Later', confirm ? () => setConfirm(false) : later, false)}
          {btn(confirm ? 'Reload anyway' : 'Reload', reload, true)}
        </View>
      </View>
    </View>
  );
}
