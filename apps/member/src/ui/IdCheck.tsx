// "ID verified": the badge members see, and the Settings card where Paid and VIP members get verified.
import { ApiError } from '@whatbox/core';
import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { IS_PREVIEW } from '../lib/backend';
import { useSession } from '../lib/session';
import { Btn, Card, H, Icon, Notice, Txt, useTheme } from './kit';

/** Green shield chip. compact: for the corner of a Browse photo. */
export function IdBadge({ compact }: { compact?: boolean }) {
  const label = 'ID verified';
  return (
    <View accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#E3F2E8', borderRadius: 999, paddingHorizontal: compact ? 7 : 10, paddingVertical: compact ? 2 : 4, alignSelf: 'flex-start' }}>
      <Icon name="shield" size={compact ? 12 : 14} color="#1F6B3D" stroke={2.4} />
      <Txt bold size={compact ? 11 : 13} color="#1F6B3D">{label}</Txt>
    </View>
  );
}

export function IdCheckCard() {
  const { api, me, refreshMe, site } = useSession();
  const t = useTheme();
  const params = useLocalSearchParams<{ idcheck?: string }>();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: 'success' | 'warn'; text: string } | null>(null);
  const v = me?.idCheck;

  // Back from the vendor's page: the result usually arrives within a few seconds.
  async function waitForResult() {
    setNote({ tone: 'success', text: 'Thanks! Checking your result…' });
    for (let i = 0; i < 10; i++) {
      const p = await refreshMe();
      const s = p?.idCheck?.status;
      if (s === 'verified') { setNote({ tone: 'success', text: 'You are ID verified. Your badge now shows on your profile.' }); return; }
      if (s === 'declined') { setNote(null); return; }
      if (s === 'review') { setNote({ tone: 'success', text: 'Your check needs a quick look by a person. This usually takes less than a day.' }); return; }
      await new Promise((r) => setTimeout(r, 2000));
    }
    setNote({ tone: 'success', text: 'Your result is on its way. Check back in a few minutes.' });
  }
  useEffect(() => { if (params.idcheck === 'done') void waitForResult(); }, [params.idcheck]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!v) return null;

  async function start() {
    setBusy(true); setNote(null);
    try {
      const back = Platform.OS === 'web' ? window.location.origin + '/me?tab=settings&idcheck=done' : Linking.createURL('/me', { queryParams: { tab: 'settings', idcheck: 'done' } });
      const { url } = await api.startIdCheck(back);
      if (Platform.OS === 'web') { window.location.assign(url); return; }
      await WebBrowser.openAuthSessionAsync(url, back);
      await waitForResult();
    } catch (e) {
      setNote({ tone: 'warn', text: e instanceof ApiError ? e.message : 'The ID check did not start. Try again.' });
    } finally { setBusy(false); }
  }

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <H size={18} level={2}>ID verification</H>
        {v.verified ? <IdBadge /> : null}
      </View>
      {v.verified ? (
        <Txt sub size={14}>{`Your profile shows the ID verified badge, so people on ${site.name} know you are real. Your ID photo and selfie were deleted after the check; we keep only the result.`}</Txt>
      ) : (
        <>
          <Txt sub size={14}>{`Show people you are real. Take a photo of your driver's license, passport or national ID, then a quick selfie. It takes about 2 minutes. Your profile gets an ID verified badge, and members can choose to see only verified people.`}</Txt>
          <View style={{ backgroundColor: t.ground, borderRadius: 12, padding: 12, gap: 6 }}>
            {[
              'Your name, ID number and photos are never shown to members.',
              `${site.name} keeps only the result. The ID check company deletes your ID photo and selfie once it's done.`,
              `Included with ${v.tiersLabel} membership, once.`,
            ].map((line) => (
              <View key={line} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                <Icon name="check" size={16} color={t.accent} stroke={2.4} />
                <Txt size={14} style={{ flex: 1 }}>{line}</Txt>
              </View>
            ))}
          </View>
          {v.status === 'declined' && !v.canStart ? <Notice tone="warn">{'Your ID check did not go through. If your photo was blurry or your ID expired, contact support and we can allow another try.'}</Notice> : null}
          {v.status === 'declined' && v.canStart ? <Notice tone="warn">{'Your last ID check did not go through. Use good light and make sure the whole ID is in the photo.'}</Notice> : null}
          {v.canStart ? (
            <Btn label={v.status === 'declined' ? 'Try again' : 'Get ID verified'} icon="shield" busy={busy} style={{ alignSelf: 'flex-start' }} onPress={start}
              disabled={IS_PREVIEW} />
          ) : v.status !== 'declined' ? <Notice tone={v.status === 'review' ? 'success' : 'warn'} icon={v.status === 'review' ? 'shield' : 'lock'}>{v.blockedReason!}</Notice> : null}
          {IS_PREVIEW && v.canStart ? <Txt sub size={12}>The clickable preview can't open the ID check.</Txt> : null}
        </>
      )}
      {note ? <Notice tone={note.tone}>{note.text}</Notice> : null}
    </Card>
  );
}
