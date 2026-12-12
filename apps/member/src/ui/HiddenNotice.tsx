// Shown where a member's own "Hide my profile from Dating / Groups" switch closes a page (visibility.ts).
import { ApiError } from '@whatbox/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../lib/session';
import { Btn, Card, ErrorText, Icon, Txt, useTheme } from './kit';

/** True when the site offers the switches and this member turned "Hide from Dating" on. */
export function useHiddenFromDating(): boolean {
  const { me, site } = useSession();
  return !!site.hideOptions && !!me?.member.hideFromDating;
}

/** True when the site offers the switches, has groups, and this member turned "Hide from Groups" on. */
export function useHiddenFromGroups(): boolean {
  const { me, site } = useSession();
  return !!site.hideOptions && !!site.groups && !!me?.member.hideFromGroups;
}

export function HiddenCard({ what }: { what: 'dating' | 'groups' }) {
  const { api, setMe, site } = useSession();
  const t = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dating = what === 'dating';
  const groupsOpen = !!site.groups && !useHiddenFromGroups();
  return (
    <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 36 }}>
      <Icon name="eye" size={30} color={t.sub} />
      <Txt bold center>{dating ? 'Your profile is hidden from Dating' : 'Your profile is hidden from Groups'}</Txt>
      <Txt sub center>{dating
        ? `Nobody finds you in Browse or Discover, and you can keep talking with people you've already messaged.${groupsOpen ? ' Groups and events still work as usual.' : ''} Turn Dating back on to browse and meet new people.`
        : 'Group members don’t see you, and group pages, chat and group events are closed for you. Your group memberships are kept for when you come back.'}</Txt>
      <ErrorText error={error} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <Btn size="sm" busy={busy} label={dating ? 'Turn Dating back on' : 'Turn Groups back on'} onPress={async () => {
          setBusy(true); setError(null);
          try { setMe(await api.updateMe(dating ? { hideFromDating: false } : { hideFromGroups: false })); }
          catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save. Try again.'); } finally { setBusy(false); }
        }} />
        {dating && groupsOpen ? <Btn size="sm" kind="secondary" label="Go to Groups" onPress={() => router.push('/groups')} /> : null}
        <Btn size="sm" kind="ghost" label="Settings" onPress={() => router.push('/me?tab=settings')} />
      </View>
    </Card>
  );
}
