// A group's logo: on a white tile so a transparent logo reads on any group color, and the picker that
// organizers (and site admins) use to add one.
import { ApiError, GROUP_LOGO } from '@whatbox/core';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { Btn, Check, ErrorText, Icon, Txt, useTheme } from './kit';

/** Width / height of a logo: the stored value, or measured once the image loads (logos added before it was stored). */
export function useLogoAspect(url?: string, known?: number) {
  const [measured, setMeasured] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (!url || known) return;
    let live = true;
    Image.getSize(url, (w, h) => { if (live && w && h) setMeasured(w / h); }, () => {});
    return () => { live = false; };
  }, [url, known]);
  return known ?? measured;
}
/** Wide images (a skyline photo, a long wordmark) show as a banner rather than in a square tile. */
export const isWideLogo = (aspect?: number) => !!aspect && aspect >= 1.6;

/** The group's logo as a banner across the top of its page, for wide images. */
export function GroupBanner({ url, aspect, name }: { url: string; aspect: number; name: string }) {
  return (
    <View style={{ width: '100%', aspectRatio: aspect, maxHeight: 280, borderRadius: 14, overflow: 'hidden', backgroundColor: '#FFFFFF' }}>
      <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityLabel={`${name} logo`} />
    </View>
  );
}

export function GroupLogo({ url, size = 48, color, name, aspect }: { url?: string; size?: number; color?: string; name: string; aspect?: number }) {
  const t = useTheme();
  const radius = Math.round(size * 0.28);
  const ar = useLogoAspect(url, aspect);
  // A wide logo gets a wider tile, so it isn't shrunk to a sliver.
  const width = isWideLogo(ar) ? Math.round(size * Math.min(ar!, 2.2)) : size;
  if (!url) {
    return (
      <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: color ?? t.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="users" size={Math.round(size / 2)} color={color ? '#FFFFFF' : t.accent} />
      </View>
    );
  }
  return (
    <View style={{ width, height: size, borderRadius: radius, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: t.line, padding: isWideLogo(ar) ? 0 : Math.round(size * 0.08), overflow: 'hidden' }}>
      <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} resizeMode={isWideLogo(ar) ? 'cover' : 'contain'} accessibilityLabel={`${name} logo`} />
    </View>
  );
}

/** Choose, replace or remove a logo. upload gets the picked file's URI and whether to clear a plain background. */
export function GroupLogoPicker({ url, name, color, upload, remove, aspect }: {
  url?: string; name: string; color?: string; aspect?: number;
  upload: (uri: string, clean: boolean) => Promise<void>;
  remove: () => Promise<void>;
}) {
  const t = useTheme();
  const [clean, setClean] = useState(true);
  const [busy, setBusy] = useState<'up' | 'rm' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const run = async (kind: 'up' | 'rm', fn: () => Promise<void>) => {
    setBusy(kind); setError(null); setDone(null);
    try { await fn(); setDone(kind === 'up' ? 'Logo saved. It shows on the group now, no need to press Save.' : 'Logo removed.'); } catch (x) { setError(x instanceof ApiError ? x.message : 'Could not save the logo.'); } finally { setBusy(null); }
  };
  return (
    <View style={{ gap: 8 }}>
      <Txt bold size={15}>Logo (optional, saves as soon as you pick it)</Txt>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
        <GroupLogo url={url} size={88} color={color} name={name} aspect={aspect} />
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
      {done ? <Txt bold size={14} color={t.accent}>{`✓ ${done}`}</Txt> : null}
      <ErrorText error={error} />
    </View>
  );
}
