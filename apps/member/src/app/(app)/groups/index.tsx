// Regional groups: mine first, then the ones near me. Members only; nobody can see who is in a group.
import type { GroupSummary } from '@whatbox/core';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { eventWhen } from '../../../lib/events';
import { useSession } from '../../../lib/session';
import { GroupLogo } from '../../../ui/GroupLogo';
import { Badge, Btn, Card, H, Icon, Loading, Notice, Txt, useTheme, type IconName } from '../../../ui/kit';

export default function Groups() {
  const { api, site } = useSession();
  const [list, setList] = useState<GroupSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api.groups().then(setList).catch((e) => { setError(e?.message ?? 'Could not load.'); setList([]); }); }, [api]);
  const mine = (list ?? []).filter((g) => g.myStatus === 'approved' || g.myStatus === 'pending');
  const others = (list ?? []).filter((g) => g.myStatus !== 'approved' && g.myStatus !== 'pending');
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
      <View style={{ maxWidth: 900, width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 24, gap: 18 }}>
        <View style={{ gap: 4 }}>
          <H size={30}>Groups</H>
          <Txt sub>Local social groups on {site.name}. Only members can see who is in a group, and only after a moderator lets them in.</Txt>
        </View>
        <GroupFeatures />
        {list?.some((g) => g.myStatus === 'approved') ? (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn size="sm" kind="ghost" icon="file" label="How groups work" onPress={() => router.push('/groups/guide')} />
            {list.some((g) => g.myRole === 'owner' || g.myRole === 'moderator')
              ? <Btn size="sm" kind="ghost" icon="file" label="Guide for organizers and moderators" onPress={() => router.push('/groups/guide?for=organizers')} /> : null}
          </View>
        ) : null}
        {error ? <Notice tone="error">{error}</Notice> : null}
        {!list ? <Loading /> : list.length === 0 ? (
          <Notice tone="info" icon="users">No groups yet. Check back soon.</Notice>
        ) : (
          <>
            {mine.length ? <H size={20} level={2}>Your groups</H> : null}
            {mine.map((g) => <GroupRow key={g.id} g={g} />)}
            {others.length ? <H size={20} level={2}>{mine.length ? 'More groups' : 'Groups near you first'}</H> : null}
            {others.map((g) => <GroupRow key={g.id} g={g} />)}
          </>
        )}
      </View>
    </ScrollView>
  );
}

// What joining a group gets you, as one short wrapping row so the group list stays near the top.
const FEATURES: { icon: IconName; label: string }[] = [
  { icon: 'pin', label: 'Groups near you' },
  { icon: 'calendar', label: 'Events and meetups' },
  { icon: 'file', label: 'Organizer announcements' },
  { icon: 'chat', label: 'Group chat' },
  { icon: 'lock', label: 'Private and moderated' },
];

function GroupFeatures() {
  const t = useTheme();
  return (
    <View role="list" aria-label="What groups offer" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {FEATURES.map((f) => (
        <View key={f.label} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: t.accentSoft }}>
          <Icon name={f.icon} size={15} color={t.accent} />
          <Txt size={13} bold color={t.accent}>{f.label}</Txt>
        </View>
      ))}
    </View>
  );
}

function GroupRow({ g }: { g: GroupSummary }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={g.name} onPress={() => router.push(`/groups/${g.id}`)}>
      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <GroupLogo url={g.logoUrl} aspect={g.logoAspect} size={56} color={g.color} name={g.name} />
          <View style={{ flex: 1, gap: 2 }}>
            <H size={19} level={3}>{g.name}</H>
            <Txt sub size={14}>{g.area}{g.meets ? ` · ${g.meets}` : ''}</Txt>
          </View>
          {g.myRole === 'owner' ? <Badge label="Organizer" /> : g.myRole === 'moderator' ? <Badge label="Moderator" /> : g.myStatus === 'approved' ? <Badge label="Member" tone="online" /> : g.myStatus === 'pending' ? <Badge label="Request sent" /> : null}
        </View>
        {g.summary ? <Txt size={15}>{g.summary}</Txt> : null}
        {g.nextEvent ? <Txt sub size={14}>Next: {g.nextEvent.title}, {eventWhen(g.nextEvent, { short: true })}</Txt> : null}
        {g.myRole === 'owner' || g.myRole === 'moderator' ? (
          <Btn size="sm" kind="secondary" icon="settings" label="Manage group" style={{ alignSelf: 'flex-start' }} onPress={() => router.push(`/groups/${g.id}/manage`)} />
        ) : null}
      </Card>
    </Pressable>
  );
}
