import { agesLabel, type ConversationSummary } from '@whatbox/core';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSession } from '../../../lib/session';
import { DeleteConversation } from '../../../ui/DeleteConversation';
import { Avatar, Badge, Card, H, Icon, Loading, relTime, Txt, useTheme } from '../../../ui/kit';

export default function Messages() {
  const { api, onEvent } = useSession();
  const t = useTheme();
  const [list, setList] = useState<ConversationSummary[] | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  useEffect(() => { api.conversations().then(setList); }, [api]);
  useEffect(() => onEvent((ev) => { if (ev.type === 'message' || ev.type === 'contact' || ev.type === 'resync') api.conversations().then(setList).catch(() => {}); }), [api, onEvent]);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={{ maxWidth: 760, width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 24, gap: 16 }}>
        <H size={30}>Messages</H>
        {!list ? <Loading /> : list.length === 0 ? (
          <Card style={{ alignItems: 'center', gap: 6 }}>
            <Icon name="chat" size={28} color={t.sub} />
            <Txt bold>No conversations yet</Txt>
            <Txt sub center>Say hello to someone from Browse.</Txt>
          </Card>
        ) : (
          <Card pad={0} style={{ overflow: 'hidden' }}>
            {list.map((c, i) => (
              <View key={c.other.id} style={{ borderTopWidth: i ? 1 : 0, borderColor: t.line }}>
                <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
                  <Pressable onPress={() => router.push(`/messages/${c.other.id}`)} accessibilityLabel={`Conversation with ${c.other.displayName}`}
                    style={({ hovered }: any) => ({ flex: 1, minWidth: 0, flexDirection: 'row', gap: 14, padding: 16, paddingRight: 4, alignItems: 'center', backgroundColor: hovered ? '#FAF8F4' : t.surface })}>
                    <View>
                      <Avatar photo={c.other.mainPhoto} size={52} />
                      {c.other.online ? <View style={{ position: 'absolute', right: 0, bottom: 2, width: 14, height: 14, borderRadius: 7, backgroundColor: '#2F7A52', borderWidth: 2, borderColor: '#FFFFFF' }} /> : null}
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, minWidth: 0 }}>
                          <Txt bold size={17} numberOfLines={1} style={{ flexShrink: 1 }}>{c.other.displayName}, {agesLabel(c.other)}</Txt>
                          {c.fromVip ? <Badge label="★ VIP" tone="alert" /> : null}
                        </View>
                        <Txt sub size={13} numberOfLines={1} style={{ flexShrink: 0 }}>{relTime(c.last.at)}</Txt>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Txt sub={!c.unread} bold={!!c.unread} size={15} numberOfLines={1} style={{ flex: 1 }}>{c.last.sealed ? '🔒 ' : c.last.fromMe ? 'You: ' : ''}{c.last.body}</Txt>
                        {c.unread ? <View style={{ backgroundColor: t.alert, borderRadius: 999, minWidth: 22, height: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}><Txt bold size={12} color="#FFFFFF">{c.unread}</Txt></View> : null}
                      </View>
                    </View>
                  </Pressable>
                  <Pressable onPress={() => setDeleting(deleting === c.other.id ? null : c.other.id)} accessibilityRole="button" accessibilityLabel={`Delete conversation with ${c.other.displayName}`}
                    style={{ width: 48, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="trash" size={19} color={t.sub} />
                  </Pressable>
                </View>
                {deleting === c.other.id ? (
                  <DeleteConversation otherId={c.other.id} name={c.other.displayName} onCancel={() => setDeleting(null)}
                    onDeleted={() => { setDeleting(null); setList((l) => l?.filter((x) => x.other.id !== c.other.id) ?? l); }} />
                ) : null}
              </View>
            ))}
          </Card>
        )}
      </View>
    </ScrollView>
  );
}
