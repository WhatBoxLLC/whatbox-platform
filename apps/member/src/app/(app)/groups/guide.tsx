// Group guides. ?for=organizers is the organizer and moderator guide, shown only to people who organize or
// moderate a group. Otherwise the members' guide, shown only to people in a group.
import { ApiError, type GroupSummary } from '@whatbox/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSession } from '../../../lib/session';
import { MemberGroupGuide, OrganizerGroupGuide } from '../../../ui/GroupGuides';
import { H, Icon, Loading, Notice, Txt, useTheme } from '../../../ui/kit';

export default function GroupGuide() {
  const { api, site } = useSession();
  const t = useTheme();
  const params = useLocalSearchParams<{ for?: string }>();
  const organizers = params.for === 'organizers';
  const [groups, setGroups] = useState<GroupSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api.groups().then(setGroups).catch((x) => setError(x instanceof ApiError ? x.message : 'Could not load.')); }, [api]);
  const allowed = groups && (organizers
    ? groups.some((g) => g.myRole === 'owner' || g.myRole === 'moderator')
    : groups.some((g) => g.myStatus === 'approved'));
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 56 }}>
      <View style={{ maxWidth: 820, width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16, gap: 16 }}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/groups'))} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' }}>
          <Icon name="back" size={18} color={t.accent} stroke={2.2} />
          <Txt bold size={15} color={t.accent}>Groups</Txt>
        </Pressable>
        <H size={30}>{organizers ? 'Guide for organizers and moderators' : 'How groups work'}</H>
        {error ? <Notice tone="error">{error}</Notice>
          : !groups ? <Loading />
          : !allowed ? <Notice tone="info" icon="users">{organizers ? 'This guide is for group organizers and moderators.' : 'This guide is for group members. Join a group to read it.'}</Notice>
          : organizers ? <OrganizerGroupGuide siteName={site.name} /> : <MemberGroupGuide siteName={site.name} />}
      </View>
    </ScrollView>
  );
}
