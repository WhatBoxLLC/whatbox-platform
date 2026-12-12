// Every group page (list, group, chat, manage) closes while the member's own "Hide from Groups" switch is on.
import { Slot } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { EventsGroupsSwitch } from '../../../ui/EventsGroupsSwitch';
import { HiddenCard, useHiddenFromGroups } from '../../../ui/HiddenNotice';
import { H } from '../../../ui/kit';

export default function GroupsLayout() {
  if (!useHiddenFromGroups()) return <Slot />;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
      <View style={{ maxWidth: 900, width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 24, gap: 18 }}>
        <H size={30}>Groups</H>
        <EventsGroupsSwitch value="groups" />
        <HiddenCard what="groups" />
      </View>
    </ScrollView>
  );
}
