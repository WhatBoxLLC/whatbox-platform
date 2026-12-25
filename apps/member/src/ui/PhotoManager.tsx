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
  const [progress, setProgress] = useState<string | null>(null);
  const [where, setWhere] = useState<PhotoKind | 'selected'>('selected');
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

  // What the last tap was about, so its progress and errors show right there.
  const start = (where: PhotoKind | 'selected') => { setWhere(where); setError(null); setInfo(null); };

  async function run(fn: () => Promise<MyProfile>) {
    if (busy) return;
    setBusy(true); start('selected');
    try { setMe(await fn()); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save that photo.'); }
    finally { setBusy(false); }
  }

  type NewPhoto = { url: string } | { tone: [string, string] };

  /** Sends new photos one after another: each gets its own checks, and one that is refused doesn't stop the rest. */
  async function upload(kind: PhotoKind, list: NewPhoto[], { replaces, note }: { replaces?: string; note?: string } = {}) {
    setBusy(true);
    const seen = new Set(photos.map((p) => p.id));
    const failed: string[] = [];
    let moved = 0;
    let sent = 0;
    try {
      for (const p of list) {
        sent++;
        if (list.length > 1) setProgress(`Adding photo ${sent} of ${list.length}…`);
        try {
          const next = await api.addPhoto({ kind, ...p, ...consent, ...(replaces ? { replaces } : {}) });
          setMe(next);
          // A new photo that WhatBox AI moved to the private photos.
          if (kind !== 'private' && next.photos.some((x) => !seen.has(x.id) && x.kind === 'private')) moved++;
          next.photos.forEach((x) => seen.add(x.id));
        } catch (e) {
          failed.push(e instanceof ApiError ? e.message : 'Could not save that photo. Check your connection and try again.');
          if (e instanceof ApiError && e.status === 401) break; // signed out: the rest would fail too
        }
      }
    } finally { setBusy(false); setProgress(null); }
    const notAdded = failed.length + list.length - sent;
    if (notAdded) {
      const why = [...new Set(failed)].join(' ');
      setError(list.length === 1 ? why : `${notAdded} of ${list.length} photos ${notAdded === 1 ? "wasn't" : "weren't"} added. ${why}`);
    }
    const notes = note ? [note] : [];
    if (moved) {
      const many = moved > 1;
      notes.push(web
        ? `${many ? `${moved} photos look like they show nudity, so they were` : `${list.length > 1 ? 'One' : 'This'} photo looks like it shows nudity, so it was`} added to your private photos. Nude photos can never be public.`
        : `${many ? `${moved} photos were` : `${list.length > 1 ? 'One' : 'This'} photo was`} added to your private photos.`);
    }
    if (notes.length) setInfo(notes.join(' '));
  }

  /** Adds to the empty spots (several at once when there is room), or puts one photo in place of `replaces`. */
  async function add(kind: PhotoKind, source: 'device' | 'sample', replaces?: string) {
    if (busy) return;
    start(replaces ? 'selected' : kind);
    if (adult && !confirmed) { setError('First tick the box to confirm everyone in your photos is 18 or older and agreed to them being posted.'); return; }
    if (source === 'sample') return upload(kind, [{ tone: TONES[Math.floor(Math.random() * TONES.length)] }], { replaces });
    const room = kind === 'main' || replaces ? 1 : me!.limits[kind] - photos.filter((p) => p.kind === kind).length;
    const several = room > 1;
    let res: ImagePicker.ImagePickerResult;
    try {
      res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], quality: IS_PREVIEW ? 0.5 : 0.9, base64: IS_PREVIEW,
        // The phone's crop screen only works for one photo at a time. Without it, iPhones would hand over HEIC
        // files the server can't read, so ask for JPEG.
        ...(several
          ? { allowsMultipleSelection: true, selectionLimit: room, orderedSelection: true, preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible }
          : { allowsEditing: true, aspect: [1, 1] as [number, number] }),
      });
    } catch { setError("Those files couldn't be opened. Choose photos only, such as JPEG or PNG."); return; }
    if (res.canceled || !res.assets?.length) return;
    // Browsers can't cap how many are picked, so take the ones that fit.
    const picked = res.assets.slice(0, room);
    const note = res.assets.length > room ? `You chose ${res.assets.length} photos and had room for ${room}, so only the first ${room} were used.` : undefined;
    // The preview keeps a data URI in the browser; the real app uploads the file itself.
    const list = picked.map((a) => ({ url: IS_PREVIEW && a.base64 ? `data:${a.mimeType ?? 'image/jpeg'};base64,${a.base64}` : a.uri }));
    await upload(kind, list, { replaces, note });
    if (replaces) setSelected(null);
  }

  const feedback = (at: PhotoKind | 'selected') => where === at ? (
    <>
      {progress ? <View accessibilityLiveRegion="polite"><Txt bold size={14} color={t.accent}>{progress}</Txt></View> : null}
      <ErrorText error={error} />
      {info ? <Notice tone="info" icon="lock">{info}</Notice> : null}
    </>
  ) : null;

  const slot = (p: PhotoView | undefined, kind: PhotoKind, i: number) => {
    if (!p) {
      return (
        <View key={kind + i} style={{ width: '31%', aspectRatio: 1, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#CFC7BB', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 6 }}>
          <Pressable accessibilityLabel={`Add ${kind} photos from your device`} disabled={busy} onPress={() => add(kind, 'device')} style={{ alignItems: 'center', gap: 2, opacity: busy ? 0.4 : 1 }}>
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
      <Txt sub size={13}>{note}{me.limits[kind] - list.length > 1 ? ` You can choose up to ${me.limits[kind] - list.length} at once.` : list.length >= me.limits[kind] ? ' To change one, tap it and choose Replace.' : ''}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: '3.5%' as any, rowGap: 10 }}>
        {Array.from({ length: me.limits[kind] }).map((_, i) => slot(list[i], kind, i))}
      </View>
      {feedback(kind)}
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
              <Btn label={main ? 'Replace from device' : 'Upload from device'} icon="image" size="sm" onPress={() => add('main', 'device')} busy={busy && where === 'main'} disabled={busy} />
              {IS_PREVIEW ? <Btn label="Use a sample photo" kind="secondary" size="sm" onPress={() => add('main', 'sample')} /> : null}
            </View>
          </View>
          {feedback('main')}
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
            {sel.kind !== 'main' ? <Btn size="sm" label="Replace" icon="image" busy={busy} onPress={() => add(sel.kind, 'device', sel.id)} /> : null}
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
      {feedback('selected')}
      {!web && photos.some((p) => p.placeholder === 'app_safe') ? <Txt sub size={12}>Some photos aren't shown in the app.</Txt> : null}
    </View>
  );
}
