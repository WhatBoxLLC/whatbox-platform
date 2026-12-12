// A group's logo: on a white tile so a transparent logo reads on any group color, and the picker that
// organizers (and site admins) use to add one.
import { ApiError, GROUP_LOGO } from '@whatbox/core';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, View } from 'react-native';
import { Btn, Check, ErrorText, Icon, Txt, useTheme } from './kit';

export function GroupLogo({ url, size = 48, color, name }: { url?: string; size?: number; color?: string; name: string }) {
  const t = useTheme();
  const radius = Math.round(size * 0.28);
  if (!url) {
    return (
      <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: color ?? t.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="users" size={Math.round(size / 2)} color={color ? '#FFFFFF' : t.accent} />
      </View>
    );
  }
  return (
    <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: t.line, padding: Math.round(size * 0.08), overflow: 'hidden' }}>
      <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} resizeMode="contain" accessibilityLabel={`${name} logo`} />
    </View>
  );
}

/** Choose, replace or remove a logo. upload gets the picked file's URI and whether to clear a plain background. */
export function GroupLogoPicker({ url, name, color, upload, remove }: {
  url?: string; name: string; color?: string;
  upload: (uri: string, clean: boolean) => Promise<void>;
  remove: () => Promise<void>;
}) {
  const [clean, setClean] = useState(true);
  const [busy, setBusy] = useState<'up' | 'rm' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async (kind: 'up' | 'rm', fn: () => Promise<void>) => {
    setBusy(kind); setError(null);
    try { await fn(); } catch (x) { setError(x instanceof ApiError ? x.message : 'Could not save the logo.'); } finally { setBusy(null); }
  };
  return (
    <View style={{ gap: 8 }}>
      <Txt bold size={15}>Logo (optional)</Txt>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
        <GroupLogo url={url} size={88} color={color} name={name} />
        <View style={{ gap: 8, flex: 1, minWidth: 220 }}>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn size="sm" kind="secondary" icon="image" label={url ? 'Change logo' : 'Add a logo'} busy={busy === 'up'} disabled={!!busy} onPress={async () => {
              // No cropping and full quality, so a PNG keeps its transparency.
              const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsEditing: false });
              if (res.canceled || !res.assets?.[0]?.uri) return;
              const uri = res.assets[0].uri;
              await run('up', () => upload(uri, clean));
            }} />
            {url ? <Btn size="sm" kind="ghost" label="Remove logo" busy={busy === 'rm'} disabled={!!busy} onPress={() => run('rm', remove)} /> : null}
          </View>
          <Check label="Clear a plain background (make it transparent)" value={clean} onChange={setClean} />
        </View>
      </View>
      <Txt sub size={13}>{GROUP_LOGO.note} It shows on the group&apos;s page and cards, and on its public page, so it&apos;s checked like member photos: no adult images, phone numbers, emails or social handles.</Txt>
      <ErrorText error={error} />
    </View>
  );
}
