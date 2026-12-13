// Owner Admin > Settings > Logo and icons: the site's logo, app icon and browser-tab icon.
// Each upload saves at once. The API makes every favicon and app-icon size from them (apps/api/src/brand.ts).
import { type AdminApi, ApiError, BRAND_DEFAULT_BACKGROUND, BRAND_NOTES, type BrandKind, type Site } from '@whatbox/core';
import * as ImagePicker from 'expo-image-picker';
import { useState, type ReactNode } from 'react';
import { Image, Linking, View } from 'react-native';
import { brandFileUrl, IS_PREVIEW } from '../lib/backend';
import { Btn, Card, Check, ErrorText, Field, H, Txt, useTheme } from './kit';
import { SaveBar } from './unsaved';

export function BrandSection({ api, site, onSite }: { api: AdminApi; site: Site; onSite: (s: Site) => void }) {
  const t = useTheme();
  const b = site.theme.brand;
  const v = b?.v ?? 0;
  const url = (file: string) => brandFileUrl(site.slug, file, v);
  const [bg, setBg] = useState(b?.iconBackground ?? BRAND_DEFAULT_BACKGROUND);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [clean, setClean] = useState(true);
  const has: Record<BrandKind, boolean> = { logo: !!b?.logoKey, icon: !!b?.iconKey, favicon: !!b?.faviconKey };

  const run = async (label: string, fn: () => Promise<Site>, msg: string) => {
    setBusy(label); setError(null); setDone(null);
    try { onSite(await fn()); setDone(msg); } catch (x) { setError(x instanceof ApiError ? x.message : 'Could not save the image.'); } finally { setBusy(null); }
  };
  const pick = async (kind: BrandKind) => {
    // Full quality and no cropping, so a PNG keeps its transparency.
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsEditing: false });
    if (res.canceled || !res.assets?.[0]?.uri) return;
    const uri = res.assets[0].uri;
    await run(kind + ':up', () => api.setBrand(site.id, kind, uri, clean), `${BRAND_NOTES[kind].label} saved. It shows on the site within a few minutes.`);
  };
  const remove = (kind: BrandKind) => run(kind + ':rm', () => api.setBrand(site.id, kind, null, false), `${BRAND_NOTES[kind].label} removed.`);

  const row = (kind: BrandKind, preview: ReactNode) => (
    <View style={{ gap: 6, paddingVertical: 8, borderTopWidth: 1, borderTopColor: t.line }}>
      <Txt bold size={16}>{BRAND_NOTES[kind].label}</Txt>
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        {preview}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Btn size="sm" kind="secondary" icon="image" label={has[kind] ? 'Replace' : 'Upload'} busy={busy === kind + ':up'} disabled={!!busy || IS_PREVIEW} onPress={() => pick(kind)} />
          {has[kind] ? <Btn size="sm" kind="ghost" label="Remove" busy={busy === kind + ':rm'} disabled={!!busy} onPress={() => remove(kind)} /> : null}
        </View>
      </View>
      <Txt sub size={13}>{BRAND_NOTES[kind].note}</Txt>
    </View>
  );

  const tile = (file: string, size: number, label: string, round = 0) => {
    const u = url(file);
    return (
      <View style={{ alignItems: 'center', gap: 4 }}>
        {u ? (
          <View style={{ borderRadius: round + 1, borderWidth: size >= 48 ? 1 : 0, borderColor: t.line, overflow: 'hidden' }}>
            <Image source={{ uri: u }} style={{ width: size, height: size }} accessibilityLabel={label} />
          </View>
        )
          : <View style={{ width: size, height: size, borderRadius: round, backgroundColor: t.accentSoft }} />}
        <Txt sub size={12}>{label}</Txt>
      </View>
    );
  };

  const logo = url('logo.png');
  return (
    <Card style={{ gap: 10 }}>
      <H size={18} level={2}>Logo and icons</H>
      <Txt sub size={14}>Your logo shows in the site header and announcement emails. The browser tab (favicon) and phone home-screen icons are tiny, so they use a square mark instead of the whole logo. Every size is made for you from what you upload here.{IS_PREVIEW ? ' Uploads work on the live site, not in this preview.' : ''}</Txt>
      <Check label="Clear a plain background (make it transparent)" value={clean} onChange={setClean} />
      {row('logo', has.logo && logo ? (
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          <View style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: t.line, borderRadius: 10, padding: 10 }}>
            <Image source={{ uri: logo }} style={{ height: 44, width: Math.min(44 * (b?.logoAspect ?? 3), 260) }} resizeMode="contain" accessibilityLabel={`${site.name} logo`} />
          </View>
          <View style={{ backgroundColor: site.theme.ground, borderWidth: 1, borderColor: t.line, borderRadius: 10, padding: 10 }}>
            <Image source={{ uri: logo }} style={{ height: 44, width: Math.min(44 * (b?.logoAspect ?? 3), 260) }} resizeMode="contain" accessibilityLabel={`${site.name} logo on the site background`} />
          </View>
        </View>
      ) : <Txt sub size={14}>No logo yet: the header shows the site name.</Txt>)}
      {row('icon', (
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-end' }}>
          {tile('apple-touch-icon.png', 76, 'Phone home screen', 17)}
          {tile('icon-maskable-512.png', 60, 'Android', 30)}
        </View>
      ))}
      {row('favicon', (
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-end' }}>
          {tile('icon-48.png', 48, '48 px', 9)}
          {tile('icon-32.png', 32, '32 px')}
          {tile('icon-16.png', 16, 'Tab, 16 px')}
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap', paddingTop: 8, borderTopWidth: 1, borderTopColor: t.line }}>
        <View style={{ width: 200 }}><Field label="Icon background color" value={bg} onChangeText={setBg} hint="Behind the mark on every icon" /></View>
        <View style={{ width: 48, height: 48, borderRadius: 10, borderWidth: 1, borderColor: t.line, backgroundColor: /^#[0-9a-f]{6}$/i.test(bg) ? bg : '#CCCCCC' }} />
        <SaveBar label="Save color" dirty={bg !== (b?.iconBackground ?? BRAND_DEFAULT_BACKGROUND)} values={bg} onSave={async () => {
          if (!/^#[0-9a-f]{6}$/i.test(bg)) { setError('Use a hex color like #FFFFFF.'); return false; }
          setError(null);
          try { onSite(await api.updateSite(site.id, { theme: { brand: { iconBackground: bg.toUpperCase() } } })); return true; } catch (x) { setError(x instanceof ApiError ? x.message : 'Could not save.'); return false; }
        }} />
      </View>
      <Txt sub size={13}>The phone apps get their icon when a new version is built for the App Store and Google Play, not the moment you upload. {url('app-icon-1024.png') ? 'The store icon (1024 × 1024, no transparency) is ready here:' : ''}</Txt>
      {url('app-icon-1024.png') ? <View style={{ alignSelf: 'flex-start' }}><Btn size="sm" kind="ghost" label="Open the 1024 px store icon" onPress={() => Linking.openURL(url('app-icon-1024.png')!)} /></View> : null}
      {done ? <Txt bold size={14} color={t.accent}>{`✓ ${done}`}</Txt> : null}
      <ErrorText error={error} />
    </Card>
  );
}
