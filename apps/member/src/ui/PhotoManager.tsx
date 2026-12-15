// Main photo + up to 6 public + up to 6 private, each rated Safe, Suggestive or Nude.
// Nude is never public: a photo rated nude (by the member or WhatBox AI) goes to the private photos.
// The phone apps never offer or show nude ones and never name them (app store rules).
import { ApiError, PHOTO_CONSENT_STATEMENT, RATING_LABEL, TONES, type MyProfile, type PhotoKind, type PhotoRating, type PhotoView } from '@whatbox/core';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { IS_PREVIEW } from '../lib/backend';
import { useSession } from '../lib/session';
import { Badge, Btn, Check, Chip, ErrorText, H, Icon, Notice, PhotoTile, Txt, useTheme } from './kit';

export function PhotoManager({ only }: { only?: PhotoKind[] }) {
  const { api, me, setMe, site } = useSession();
  const t = useTheme();
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const web = Platform.OS === 'web';
  const nudeOk = site.explicitPhotosAllowed && web;
  // Adult sites: the uploader confirms age and consent for everyone in each photo (kept as a record).
  const adult = site.mode === 'adult';
  const [confirmed, setConfirmed] = useState(false);
  const consent = adult ? { consent: true } : {};
  if (!me) return null;
  const photos = me.photos;
  const main = photos.find((p) => p.kind === 'main');
  const pub = photos.filter((p) => p.kind === 'public');
  const priv = photos.filter((p) => p.kind === 'private');
  const sel = photos.find((p) => p.id === selected);

  async function run(fn: () => Promise<MyProfile>, kind?: PhotoKind) {
    setBusy(true); setError(null); setInfo(null);
    try {
      const before = new Set(photos.map((p) => p.id));
      const next = await fn();
      setMe(next);
      // A new photo that WhatBox AI (or the member's own Nude rating) moved to the private photos.
      const added = next.photos.find((p) => !before.has(p.id));
      if (kind && kind !== 'private' && added?.kind === 'private') {
        setInfo(web ? 'This photo looks like it shows nudity, so it was added to your private photos. Nude photos can never be public.' : 'This photo was added to your private photos.');
      }
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save that photo.'); }
    finally { setBusy(false); }
  }

  async function add(kind: PhotoKind, source: 'device' | 'sample') {
    if (adult && !confirmed) { setError('First tick the box to confirm everyone in your photos is 18 or older and agreed to them being posted.'); return; }
    if (source === 'sample') {
      const tone = TONES[Math.floor(Math.random() * TONES.length)];
      return run(() => api.addPhoto({ kind, tone, ...consent }), kind);
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: IS_PREVIEW ? 0.5 : 0.9, base64: IS_PREVIEW, allowsEditing: true, aspect: [1, 1] });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    // The preview keeps a data URI in the browser; the real app uploads the file itself.
    const url = IS_PREVIEW && a.base64 ? `data:${a.mimeType ?? 'image/jpeg'};base64,${a.base64}` : a.uri;
    return run(() => api.addPhoto({ kind, url, ...consent }), kind);
  }

  const slot = (p: PhotoView | undefined, kind: PhotoKind, i: number) => {
    if (!p) {
      return (
        <View key={kind + i} style={{ width: '31%', aspectRatio: 1, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#CFC7BB', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 6 }}>
          <Pressable accessibilityLabel={`Add ${kind} photo from your device`} onPress={() => add(kind, 'device')} style={{ alignItems: 'center', gap: 2 }}>
            <Icon name="plus" color={t.accent} />
            <Txt size={12} bold color={t.accent}>Upload</Txt>
          </Pressable>
          {IS_PREVIEW ? (
            <Pressable accessibilityLabel={`Add a sample ${kind} photo`} onPress={() => add(kind, 'sample')}>
              <Txt size={11} sub>or use a sample</Txt>
            </Pressable>
          ) : null}
        </View>
      );
    }
    const on = selected === p.id;
    return (
      <Pressable key={p.id} accessibilityLabel={`${kind} photo ${i + 1}`} onPress={() => setSelected(on ? null : p.id)} style={{ width: '31%', aspectRatio: 1 }}>
        <PhotoTile photo={p} style={{ flex: 1, borderWidth: on ? 3 : 0, borderColor: t.accent }}>
          <View style={{ position: 'absolute', top: 6, left: 6, gap: 4 }}>
            {p.status === 'pending' ? <Badge label="In review" tone="dark" /> : null}
            {p.status === 'rejected' ? <Badge label="Not approved" tone="alert" /> : null}
            {p.rating !== 'safe' && !p.placeholder ? <Badge label={RATING_LABEL[p.rating]} tone="dark" /> : null}
          </View>
        </PhotoTile>
      </Pressable>
    );
  };

  const section = (title: string, kind: PhotoKind, list: PhotoView[], note: string) => (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <H size={17} level={3}>{title}</H>
        <Txt sub size={14}>{list.length} of {me.limits[kind]}</Txt>
      </View>
      <Txt sub size={13}>{note}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: '3.5%' as any, rowGap: 10 }}>
        {Array.from({ length: me.limits[kind] }).map((_, i) => slot(list[i], kind, i))}
      </View>
    </View>
  );

  const show = (k: PhotoKind) => !only || only.includes(k);

  return (
    <View style={{ gap: 22 }}>
      {show('main') ? (
        <View style={{ gap: 10 }}>
          <H size={17} level={3}>Main photo</H>
          <Txt sub size={13}>Shown on your card in search. A clear photo of your face gets the most replies.</Txt>
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            {main ? (
              <Pressable accessibilityLabel="Main photo" onPress={() => setSelected(selected === main.id ? null : main.id)} style={{ width: 120, height: 140 }}>
                <PhotoTile photo={main} radius={16} style={{ flex: 1, borderWidth: selected === main.id ? 3 : 0, borderColor: t.accent }}>
                  {main.status === 'pending' ? <View style={{ position: 'absolute', top: 6, left: 6 }}><Badge label="In review" tone="dark" /></View> : null}
                </PhotoTile>
              </Pressable>
            ) : (
              <View style={{ width: 120, height: 140, borderRadius: 16, backgroundColor: '#EFEAE2' }} />
            )}
            <View style={{ gap: 8, flex: 1 }}>
              <Btn label={main ? 'Replace from device' : 'Upload from device'} icon="image" size="sm" onPress={() => add('main', 'device')} busy={busy} />
              {IS_PREVIEW ? <Btn label="Use a sample photo" kind="secondary" size="sm" onPress={() => add('main', 'sample')} /> : null}
            </View>
          </View>
        </View>
      ) : null}
      {adult ? (
        <View style={{ gap: 4 }}>
          <Check label={PHOTO_CONSENT_STATEMENT} value={confirmed} onChange={setConfirmed} />
          <Txt sub size={12}>We keep a record of this for each photo you add. Every photo is reviewed before other members see it.</Txt>
        </View>
      ) : null}
      {show('public') ? section('Public photos', 'public', pub, web ? 'Any signed-in member can see these. Suggestive is fine here; nudity is not.' : 'Any signed-in member can see these.') : null}
      {show('private') ? section('Private photos', 'private', priv, `Members have to ask. You approve each request and can revoke it any time.${nudeOk ? ' Nude photos are allowed here, private only. Members who can see your private photos see suggestive and nude ones blurred until they tap to view.' : ''}`) : null}

      {sel ? (
        <View style={{ backgroundColor: t.accentSoft, borderRadius: 14, padding: 14, gap: 12 }}>
          <Txt bold size={14}>Selected {sel.kind} photo</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {sel.kind !== 'main' && sel.rating !== 'explicit' ? <Btn size="sm" kind="secondary" label="Make main" onPress={() => run(() => api.updatePhoto(sel.id, { kind: 'main', rating: 'safe' }))} /> : null}
            {sel.kind !== 'public' && sel.rating !== 'explicit' ? <Btn size="sm" kind="secondary" label="Move to public" onPress={() => run(() => api.updatePhoto(sel.id, { kind: 'public' }))} /> : null}
            {sel.kind !== 'private' ? <Btn size="sm" kind="secondary" label="Move to private" onPress={() => run(() => api.updatePhoto(sel.id, { kind: 'private' }))} /> : null}
            <Btn size="sm" kind="danger" label="Delete" onPress={() => { setSelected(null); run(() => api.deletePhoto(sel.id)); }} />
          </View>
          {sel.kind !== 'main' && (web || sel.rating !== 'explicit') ? (
            <View style={{ gap: 6 }}>
              <Txt size={13} bold>Content rating</Txt>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                {(['safe', 'suggestive', ...(nudeOk ? ['explicit'] : [])] as PhotoRating[]).map((r) => (
                  <Chip key={r} label={RATING_LABEL[r]} selected={sel.rating === r} onPress={() => {
                    if (adult && r === 'explicit' && !confirmed) { setError('First tick the box to confirm everyone in this photo is 18 or older and agreed to it being posted.'); return; }
                    run(() => api.updatePhoto(sel.id, { rating: r, ...consent }));
                  }} />
                ))}
              </View>
              {web ? <Txt sub size={12}>{nudeOk
                ? `Rate honestly: suggestive (revealing, underwear) or nude. Nude photos move to your private photos.`
                : `Suggestive (revealing, underwear) is fine. ${site.name} does not allow nude photos.`}</Txt> : null}
            </View>
          ) : null}
        </View>
      ) : null}
      <ErrorText error={error} />
      {info ? <Notice tone="info" icon="lock">{info}</Notice> : null}
      {!web && photos.some((p) => p.placeholder === 'app_safe') ? <Txt sub size={12}>Some photos aren't shown in the app.</Txt> : null}
    </View>
  );
}
