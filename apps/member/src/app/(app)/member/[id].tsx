import { agesLabel, ApiError, RATING_LABEL, COUPLE_MIXES, coupleLabel, GENDERS, type MemberProfile, type PhotoView, type Translation } from '@whatbox/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { awayLabel } from '../../../lib/distance';
import { useSession } from '../../../lib/session';
import { usDate } from '../../../lib/dates';
import { useHolidayLike } from '../../../ui/Holiday';
import { IdBadge } from '../../../ui/IdCheck';
import { Badge, Btn, Card, Chip, ErrorText, Field, H, Icon, Loading, Notice, PhotoTile, Txt, useTheme, useWide } from '../../../ui/kit';
import { PhotoArrows, PhotoViewer, useArrowKeys, usePhotoGestures, viewablePhotos } from '../../../ui/PhotoViewer';
import { Translatable } from '../../../ui/Translatable';

export default function ProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, me, site } = useSession();
  const t = useTheme();
  const like = useHolidayLike();
  const wide = useWide(900);
  const [p, setP] = useState<MemberProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [big, setBig] = useState<PhotoView | undefined>();
  const [safety, setSafety] = useState(false);
  const [reportPhoto, setReportPhoto] = useState<PhotoView | null>(null);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [full, setFull] = useState<PhotoView | null>(null);
  // Blurred private photos this member chose to open on this visit (they blur again next time).
  const [opened, setOpened] = useState<Record<string, PhotoView>>({});
  const [opening, setOpening] = useState(false);
  const shown = (ph: PhotoView | undefined) => (ph && opened[ph.id]) || ph;

  // < > cycle through every photo this member may see: main, public, then private ones shared with them.
  // Locked, explicit-filtered and app-safe stand-ins never come up.
  const cycle = p ? viewablePhotos([p.mainPhoto, ...p.publicPhotos, ...p.privatePhotos].map(shown)) : [];
  const at = cycle.findIndex((x) => x.id === big?.id);
  // From the photo showing right now, so two quick taps always move two photos.
  const step = (d: number) => {
    if (cycle.length < 2) return;
    setBig((cur) => {
      const i = cycle.findIndex((x) => x.id === cur?.id);
      return cycle[i < 0 ? 0 : (i + d + cycle.length) % cycle.length];
    });
  };
  useArrowKeys(!!p && !full && !safety, () => step(-1), () => step(1));
  const canOpen = !!big && !big.placeholder && !big.blurred;
  const { style: gestureStyle, ...gestures } = usePhotoGestures({
    count: cycle.length, onPrev: () => step(-1), onNext: () => step(1), onTap: () => { if (canOpen) setFull(big); },
  });

  const load = useCallback(async () => {
    try { const r = id === 'me' ? await api.previewProfile() : await api.profile(id); setP(r); setBig(r.mainPhoto); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not load.'); }
  }, [api, id]);
  useEffect(() => { load(); }, [load]);

  if (error) return <View style={{ padding: 24 }}><Notice tone="error">{error}</Notice></View>;
  if (!p) return <Loading />;

  const act = async (fn: () => Promise<unknown>, msg?: string) => {
    setError(null);
    try { await fn(); if (msg) setNote(msg); await load(); } catch (e) { setError(e instanceof ApiError ? e.message : 'Something went wrong.'); }
  };
  const privNote = {
    none: `${p.displayName} approves who can see these, and can revoke access.`,
    requested: `Request sent. ${p.displayName} decides who can see these.`,
    granted: `${p.displayName} shared these with you.`,
    denied: `${p.displayName} keeps these private.`,
    revoked: `${p.displayName} keeps these private.`,
  }[p.privateAccess];
  const preview = !!p.preview;
  const lookingFor = [
    ...(p.seekingCouples ?? []).map((c) => COUPLE_MIXES.find((x) => x.value === c)?.short.replace('couple', 'couples') ?? c),
    p.seeking ? p.seeking.map((s) => (p.seekingCouples ? 'single ' : '') + (GENDERS.find((g) => g.value === s)?.plural ?? s).replace(/^(Women|Men)$/, (x) => (p.seekingCouples ? x.toLowerCase() : x))).join(', ') : '',
    p.ageMin !== undefined ? `${p.ageMin} to ${p.ageMax}` : '',
  ].filter(Boolean).join(', ');
  const all = [p.mainPhoto, ...p.publicPhotos].filter(Boolean) as PhotoView[];

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 56 }}>
      <View style={{ maxWidth: 1200, width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16 }}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/browse'))} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' }}>
          <Icon name="back" size={18} color={t.accent} stroke={2.2} />
          <Txt bold size={15} color={t.accent}>{preview ? 'Back' : 'Back to results'}</Txt>
        </Pressable>
        {preview ? (
          <Notice tone="info" icon="eye" title="This is how other members see your profile">
            Only approved photos show, and your private photos stay locked until you share them. Preferences you keep private aren't shown, but they still decide who we suggest to you.
          </Notice>
        ) : null}

        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 32, marginTop: 8, alignItems: 'flex-start' }}>
          <View style={{ flex: wide ? 1 : undefined, width: '100%', gap: 14 }}>
            <View {...gestures} style={gestureStyle}>
              <Pressable onPress={() => canOpen && setFull(big)} disabled={!canOpen} accessibilityRole="button" accessibilityLabel="View photo full size" style={{ pointerEvents: 'none' }}>
                <PhotoTile photo={big} radius={22} style={{ height: wide ? 560 : 440 }} silhouette="80%" fit="contain"
                  blurLabel={big?.blurred ? `${p.displayName} marked this photo ${RATING_LABEL[big.rating].toLowerCase()}. It stays blurred unless you choose to view it.` : undefined}>
                  {big?.id === p.mainPhoto?.id ? <View style={{ position: 'absolute', left: 16, top: 16 }}><Badge label="Main photo" tone="online" /></View> : null}
                  {big && p.privatePhotos.some((x) => x.id === big.id) ? <View style={{ position: 'absolute', left: 16, top: 16 }}><Badge label="Private photo" tone="accent" /></View> : null}
                </PhotoTile>
              </Pressable>
              <PhotoArrows index={Math.max(0, at)} count={cycle.length} onPrev={() => step(-1)} onNext={() => step(1)} />
            </View>
            {big?.blurred ? (
              <View style={{ alignItems: 'center', gap: 6 }}>
                <Btn label={`View this ${RATING_LABEL[big.rating].toLowerCase()} photo`} icon="eye" busy={opening} onPress={async () => {
                  setOpening(true); setError(null);
                  try { const r = await api.revealPhoto(p.id, big.id); setOpened((o) => ({ ...o, [r.id]: r })); setBig(r); }
                  catch (e) { setError(e instanceof ApiError ? e.message : 'Could not open that photo.'); }
                  finally { setOpening(false); }
                }} />
                <Txt sub size={13} style={{ textAlign: 'center' }}>Opens this photo once, and we note that you chose to view it. Turn blurring off in Me → Settings.</Txt>
              </View>
            ) : null}
            {!preview && big && !big.placeholder ? (
              <Pressable accessibilityRole="button" onPress={() => { setReportPhoto(big); setReason(''); setSafety(true); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-end', minHeight: 36 }}>
                <Icon name="flag" size={15} color={t.sub} />
                <Txt sub size={14}>Report this photo</Txt>
              </Pressable>
            ) : null}
            {all.length > 1 ? (
              <>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <H size={16} level={2}>Public photos</H>
                  <Txt sub size={14}>{p.publicPhotos.length} of 6</Txt>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {all.map((ph, i) => (
                    <Pressable key={ph.id} accessibilityLabel={`Photo ${i + 1}`} onPress={() => setBig(ph)} style={{ flex: 1, aspectRatio: 1, maxWidth: 90 }}>
                      <PhotoTile photo={ph} style={{ flex: 1, borderWidth: big?.id === ph.id ? 3 : 0, borderColor: t.accent }} />
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
            {p.publicPhotosLocked > 0 ? (
              <Notice tone="info" icon="lock" title={`${p.publicPhotosLocked} more photo${p.publicPhotosLocked === 1 ? '' : 's'}`}>{p.upgradeHint ?? 'Upgrade to see all photos.'}</Notice>
            ) : null}

            {p.privatePhotoCount > 0 ? (
              <Card pad={18} style={{ gap: 14, marginTop: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <View style={{ flex: 1, minWidth: 200 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Icon name="lock" size={18} color={t.ink} />
                      <H size={16} level={2}>Private photos · {p.privatePhotoCount}</H>
                    </View>
                    <Txt sub size={14}>{privNote}</Txt>
                  </View>
                  {!preview && p.privateAccess === 'none' && p.canRequestPrivate ? <Btn label="Request access" size="sm" onPress={() => act(() => api.requestAccess(p.id))} /> : null}
                  {!preview && p.privateAccess === 'none' && !p.canRequestPrivate ? <Btn label="Upgrade to request" kind="secondary" size="sm" icon="lock" onPress={() => router.push('/me?tab=settings')} /> : null}
                  {p.privateAccess === 'requested' ? <Btn label="Requested" kind="soft" size="sm" disabled /> : null}
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {p.privatePhotos.map(shown).map((ph) => ph && (
                    <Pressable key={ph.id} disabled={!!ph.placeholder} onPress={() => setBig(ph)} style={{ flex: 1, aspectRatio: 1, maxWidth: 90 }}>
                      <PhotoTile photo={ph} style={{ flex: 1, borderWidth: big?.id === ph.id ? 3 : 0, borderColor: t.accent }} />
                    </Pressable>
                  ))}
                </View>
                {p.privatePhotos.some((ph) => ph.placeholder === 'app_safe') ? <Txt sub size={13}>Some photos aren't shown in the app.</Txt> : null}
              </Card>
            ) : null}
          </View>

          <View style={{ flex: wide ? 1 : undefined, width: '100%', gap: 18 }}>
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <H size={40}>{p.displayName}, {agesLabel(p)}</H>
                {p.tier === 'vip' ? <Badge label="★ VIP" tone="alert" /> : null}
                {p.idVerified ? <IdBadge /> : null}
                {p.verified && !site.idVerification ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: t.accentSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                    <Icon name="check" size={14} color={t.accent} stroke={2.6} />
                    <Txt bold size={13} color={t.accent}>Verified</Txt>
                  </View>
                ) : null}
              </View>
              {p.couple ? <Txt bold style={{ marginTop: 6 }}>{coupleLabel(p)}</Txt> : null}
              <Txt sub style={{ marginTop: 6 }}>{p.place}{p.miles !== null ? ` · ${awayLabel(p.miles, me!.member.unitsResolved, true)}` : ''}{p.online ? ' · Online now' : ''}</Txt>
              {p.reachStyle ? (
                <View accessibilityLabel={`Reach-out style: ${p.reachStyle.label}. ${p.reachStyle.text}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: t.accentSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                    <Icon name="chat" size={14} color={t.accent} />
                    <Txt bold size={13} color={t.accent}>{p.reachStyle.label}</Txt>
                  </View>
                  <Txt sub size={13} style={{ flexShrink: 1 }}>{p.reachStyle.text}</Txt>
                </View>
              ) : null}
            </View>

            {preview ? (
              <Btn label="Edit my profile" kind="secondary" onPress={() => router.push('/me?tab=profile')} style={{ alignSelf: 'flex-start' }} />
            ) : <>
            <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
              <Btn flex label="Message" icon="chat" disabled={!p.canMessage} onPress={() => router.push(`/messages/${p.id}`)} style={{ minWidth: 150 }} />
              <Btn flex label={p.likedByMe ? 'Liked' : 'Like'} icon="heart" kind={p.likedByMe ? 'soft' : 'danger'}
                dressed={like ? { bg: p.likedByMe ? like.bg : t.surface, fg: p.likedByMe ? like.heart : like.bg, border: like.bg, topper: like.topper } : undefined} onPress={() => act(async () => {
                const r = await api.like(p.id, !p.likedByMe);
                setNote(r.mutual ? `You and ${p.displayName} like each other.` : null);
              })} style={{ minWidth: 120 }} />
              <Pressable accessibilityLabel={p.favoritedByMe ? 'Remove from favorites' : 'Add to favorites'} aria-pressed={p.favoritedByMe}
                onPress={() => act(() => api.favorite(p.id, !p.favoritedByMe), p.favoritedByMe ? undefined : `Saved to your favorites. ${p.displayName} isn't told.`)}
                style={{ width: 50, height: 50, borderRadius: 25, borderWidth: 1.5, borderColor: p.favoritedByMe ? '#D9A43A' : t.line, backgroundColor: p.favoritedByMe ? '#FFF4DC' : t.surface, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="star" size={20} color={p.favoritedByMe ? '#A8740F' : t.sub} />
              </Pressable>
              <Pressable accessibilityLabel="Block or report" onPress={() => { setReportPhoto(null); setSafety(!safety); }} style={{ width: 50, height: 50, borderRadius: 25, borderWidth: 1.5, borderColor: t.line, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="flag" size={20} color={t.sub} />
              </Pressable>
            </View>
            {p.messageLockReason ? <Notice tone="warn" icon="lock">{p.messageLockReason}</Notice> : null}
            </>}
            {note ? <Notice tone="success" icon="heart">{note}</Notice> : null}
            <ErrorText error={error} />

            {safety ? (
              <Card style={{ gap: 12 }}>
                <H size={18} level={2}>{reportPhoto ? 'Report this photo' : 'Safety'}</H>
                {reportPhoto ? (
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                    <PhotoTile photo={reportPhoto} style={{ width: 64, height: 64 }} />
                    <Txt sub size={14} style={{ flex: 1 }}>Our safety team will see this photo with your report. {p.displayName} won't know who reported it.</Txt>
                  </View>
                ) : <Txt sub size={14}>Reports are private. {p.displayName} won't know who reported them.</Txt>}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {(reportPhoto ? ['Not them', 'Stolen or fake photo', 'Explicit', 'Shows someone else', 'Underage'] : ['Asked for money', 'Pushing to another app', 'Fake profile', 'Rude or abusive', 'Underage']).map((r) => (
                    <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
                  ))}
                </View>
                <Field label="Anything else? (optional)" value={reason} onChangeText={setReason} />
                <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                  <Btn label="Send report" kind="danger" size="sm" onPress={() => act(() => api.report(p.id, reason, reportPhoto ? { photoId: reportPhoto.id } : undefined), 'Thanks. The safety team will review this.').then(() => { setSafety(false); setReportPhoto(null); })} />
                  {reportPhoto ? <Btn label="Cancel" kind="secondary" size="sm" onPress={() => { setSafety(false); setReportPhoto(null); }} /> : null}
                  <Btn label={p.blockedByMe ? 'Unblock' : `Block ${p.displayName}`} kind="secondary" size="sm" onPress={() => act(() => api.block(p.id, !p.blockedByMe), p.blockedByMe ? 'Unblocked.' : `${p.displayName} can no longer see you or message you.`)} />
                </View>
              </Card>
            ) : null}

            {p.cautions?.map((c) => <Notice key={c} tone="error" icon="flag" title="Please ask first">{c}</Notice>)}

            <Card>
              <H size={18} level={2} style={{ marginBottom: 8 }}>About me</H>
              <Translatable text={p.about} lang={p.aboutLang} load={() => api.translate({ memberId: p.id, field: 'about' })}>
                {(about) => <Txt>{about || `${p.displayName} hasn't written anything yet.`}</Txt>}
              </Translatable>
            </Card>

            {p.details.length || lookingFor ? (
              <Card>
                <H size={18} level={2} style={{ marginBottom: 14 }}>Details</H>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
                  {lookingFor ? <Detail label="Looking for" value={lookingFor} /> : null}
                  {p.details.map((d) => <Detail key={d.key} label={d.label} value={d.value} lang={d.lang} load={() => api.translate({ memberId: p.id, field: d.key })} />)}
                </View>
              </Card>
            ) : null}

            {p.people?.map((who, i) => (
              <Card key={i}>
                <H size={18} level={2} style={{ marginBottom: 14 }}>{who.name || (i === 0 ? 'Partner one' : 'Partner two')}</H>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
                  <Detail label="Age" value={String(who.age)} />
                  <Detail label="Gender" value={GENDERS.find((g) => g.value === who.gender)?.label ?? who.gender} />
                  {who.details.map((d) => <Detail key={d.key} label={d.label} value={d.value} lang={d.lang} load={() => api.translate({ memberId: p.id, field: (i === 1 ? 'partner.' : '') + d.key })} />)}
                </View>
              </Card>
            ))}

            {p.events?.length ? (
              <Card>
                <H size={18} level={2} style={{ marginBottom: 12 }}>Events</H>
                <View style={{ gap: 10 }}>
                  {p.events.map((ev) => (
                    <Pressable key={ev.id} accessibilityRole="link" onPress={() => router.push(`/events/${ev.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Icon name="calendar" size={18} color={t.accent} />
                      <View style={{ flex: 1 }}>
                        <Txt bold>{ev.title}</Txt>
                        <Txt sub size={13}>{ev.past ? 'Went' : 'Going'} · {usDate(ev.startsAt)} · {ev.online ? 'Online' : ev.city}</Txt>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </Card>
            ) : null}

            {p.interests.length ? (
              <Card>
                <H size={18} level={2} style={{ marginBottom: 12 }}>Interests</H>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {p.interests.map((i) => <Chip key={i} label={i} />)}
                </View>
              </Card>
            ) : null}
          </View>
        </View>
      </View>
      <PhotoViewer photo={full} photos={cycle} onChange={setBig} onClose={() => setFull(null)} />
    </ScrollView>
  );
}

function Detail({ label, value, lang, load }: { label: string; value: string; lang?: string; load?: () => Promise<Translation> }) {
  // A long answer in another language takes the full width, with its own "See translation".
  return (
    <View style={{ width: lang ? '100%' : '50%', paddingRight: 12 }}>
      <Txt sub size={13}>{label}</Txt>
      {lang && load ? <Translatable text={value} lang={lang} load={load}>{(v) => <Txt bold>{v}</Txt>}</Translatable> : <Txt bold>{value}</Txt>}
    </View>
  );
}
