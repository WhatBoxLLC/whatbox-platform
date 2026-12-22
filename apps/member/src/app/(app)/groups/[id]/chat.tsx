// A group's chat, emojis welcome. Posts get the same checks as profiles (contact details, sexual or hateful wording,
// scams): a post that breaks them is never shown to the group, two warnings, then group chat pauses for 7 days,
// and the author goes to Moderation → Chat. Anyone in the group can report a post (app store rule: every kind of
// member content can be reported). Refreshes every 10 seconds while open.
import { ApiError, type GroupChat, type GroupView } from '@whatbox/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '../../../../lib/session';
import { usDate } from '../../../../lib/dates';
import { EmojiPanel, EmojiToggle, insertEmoji } from '../../../../ui/EmojiPicker';
import { Avatar, Badge, Btn, clockTime, fonts, Icon, Loading, Notice, relTime, Txt, useTheme } from '../../../../ui/kit';

export default function GroupChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useSession();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [g, setG] = useState<GroupView | null>(null);
  const [chat, setChat] = useState<GroupChat | null>(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [emojis, setEmojis] = useState(false);
  const sel = useRef<{ start: number; end: number } | null>(null);
  const input = useRef<any>(null);
  const pick = (e: string) => { const r = insertEmoji(body, sel.current, e); setBody(r.text); sel.current = { start: r.cursor, end: r.cursor }; };
  const [error, setError] = useState<{ text: string; code: string } | null>(null);
  const scroll = useRef<any>(null);
  const [reporting, setReporting] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reported, setReported] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    try { setChat(await api.groupChat(id)); } catch (e) { setError({ text: e instanceof ApiError ? e.message : 'Could not load.', code: '' }); }
  }, [api, id]);
  useEffect(() => { api.group(id).then(setG).catch(() => undefined); load(); const iv = setInterval(load, 10_000); return () => clearInterval(iv); }, [api, id, load]);
  useEffect(() => { setTimeout(() => scroll.current?.scrollToEnd({ animated: false }), 30); }, [chat?.posts.length]);

  async function send() {
    if (!body.trim()) return;
    setBusy(true); setError(null);
    try { setChat(await api.postGroupChat(id, body)); setBody(''); sel.current = null; setEmojis(false); } catch (e) {
      setError({ text: e instanceof ApiError ? e.message : 'Could not send.', code: e instanceof ApiError ? e.code : '' });
      if (e instanceof ApiError && e.code === 'chat_paused') load();
    } finally { setBusy(false); }
  }
  async function remove(postId: string) {
    try { await api.removeGroupPost(id, postId); await load(); } catch (e) { setError({ text: e instanceof ApiError ? e.message : 'Could not remove.', code: '' }); }
  }

  if (!chat) return error ? <View style={{ padding: 20 }}><Notice tone="error">{error.text}</Notice></View> : <Loading />;
  const a = chat.access;
  const blocked = error && (error.code === 'contact_blocked' || error.code === 'chat_paused');

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={insets.top}>
      <View style={{ backgroundColor: t.surface, borderBottomWidth: 1, borderColor: t.line }}>
        <View style={{ maxWidth: 900, width: '100%', alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable accessibilityLabel="Back to the group" onPress={() => (router.canGoBack() ? router.back() : router.replace(`/groups/${id}`))} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}>
            <Icon name="back" size={22} color={t.accent} stroke={2.2} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Txt bold size={17}>{g?.name ?? 'Group chat'}</Txt>
            <Txt sub size={13}>Members only. Be kind: no contact details or sexual talk.</Txt>
          </View>
        </View>
      </View>
      <ScrollView ref={scroll} contentContainerStyle={{ paddingBottom: 20 }}>
        <View style={{ maxWidth: 900, width: '100%', alignSelf: 'center', paddingHorizontal: 16, paddingTop: 16, gap: 14 }}>
          {!a.allowed ? (
            <Notice tone="warn" icon="lock" title={a.pausedUntil ? 'Chat paused' : 'Chat is for members with a paid membership'}>
              {a.pausedUntil ? `Your group chat is paused until ${usDate(a.pausedUntil)} because posts of yours broke the group chat rules.` : (a.reason ?? '')}
            </Notice>
          ) : chat.posts.length === 0 ? (
            <Notice tone="info" icon="chat">No posts yet. Say hello to the group.</Notice>
          ) : chat.posts.map((p) => (
            <View key={p.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Pressable accessibilityRole="link" accessibilityLabel={p.author.displayName} onPress={() => router.push(`/member/${p.author.id}`)}>
                <Avatar photo={p.author.mainPhoto} size={36} />
              </Pressable>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Txt bold size={14}>{p.mine ? 'You' : p.author.displayName}</Txt>
                  {p.author.role === 'owner' || p.author.role === 'moderator' ? <Badge label={p.author.role === 'owner' ? 'Organizer' : 'Moderator'} /> : null}
                  <Txt sub size={12}>{Date.now() - Date.parse(p.at) < 86_400_000 ? clockTime(p.at) : relTime(p.at)}</Txt>
                </View>
                <Txt size={15}>{p.body}</Txt>
                <View style={{ flexDirection: 'row', gap: 14 }}>
                  {p.mine || g?.isModerator ? (
                    <Pressable accessibilityRole="button" onPress={() => remove(p.id)} style={{ alignSelf: 'flex-start', minHeight: 28, justifyContent: 'center' }}>
                      <Txt sub size={12}>Remove</Txt>
                    </Pressable>
                  ) : null}
                  {!p.mine ? (
                    reported.has(p.id) ? <Txt sub size={12} style={{ minHeight: 28, lineHeight: 28 }}>Reported</Txt> : (
                      <Pressable accessibilityRole="button" accessibilityLabel="Report this post" onPress={() => { setReporting(reporting === p.id ? null : p.id); setReportReason(''); }} style={{ alignSelf: 'flex-start', minHeight: 28, justifyContent: 'center' }}>
                        <Txt sub size={12} style={{ textDecorationLine: 'underline' }}>Report</Txt>
                      </Pressable>
                    )
                  ) : null}
                </View>
                {reporting === p.id ? (
                  <View style={{ backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, borderRadius: 12, padding: 12, gap: 8 }}>
                    <Txt bold size={14}>Report this post</Txt>
                    <Txt sub size={13}>{`Our safety team will see it with your report. ${p.author.displayName} won't know who reported it. To stop seeing their posts, block them from their profile.`}</Txt>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {['Rude or abusive', 'Sexual', 'Hateful', 'Asked for money', 'Spam', 'Seems fake', 'Might be under 18'].map((r) => (
                        <Btn key={r} size="sm" kind={reportReason === r ? 'primary' : 'secondary'} label={r} onPress={() => setReportReason(r)} />
                      ))}
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Btn size="sm" kind="danger" label="Send report" disabled={!reportReason} onPress={async () => {
                        try { await api.report(p.author.id, reportReason, { groupPostId: p.id }); setReported(new Set([...reported, p.id])); setReporting(null); }
                        catch (e) { setError({ text: e instanceof ApiError ? e.message : 'Could not send the report.', code: '' }); }
                      }} />
                      <Btn size="sm" kind="secondary" label="Cancel" onPress={() => setReporting(null)} />
                    </View>
                  </View>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
      {a.allowed ? (
        <View style={{ borderTopWidth: 1, borderColor: t.line, backgroundColor: t.surface }}>
          <View style={{ maxWidth: 900, width: '100%', alignSelf: 'center', padding: 12, gap: 8 }}>
            {error ? <Notice tone={blocked ? 'warn' : 'error'} icon={blocked ? 'shield' : 'flag'} title={blocked ? 'Not sent' : undefined}>{error.text}</Notice> : null}
            {a.strikes > 0 && !error ? <Txt sub size={13}>{`Reminder: posts with contact details, sexual or hateful wording aren't shown. ${Math.min(a.strikes, 2)} of 2 warnings used this month.`}</Txt> : null}
            {emojis ? <EmojiPanel onPick={pick} /> : null}
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
              <EmojiToggle open={emojis} onPress={() => setEmojis(!emojis)} size={48} />
              <TextInput
                ref={input} onSelectionChange={(e: any) => { sel.current = e.nativeEvent.selection; }}
                accessibilityLabel="Write to the group" placeholder="Write to the group" placeholderTextColor="#8C948F" value={body} onChangeText={setBody} multiline maxLength={1000}
                style={{ flex: 1, fontFamily: fonts(t).body, fontSize: 16, color: t.ink, backgroundColor: t.ground, borderRadius: 14, borderWidth: 1, borderColor: t.line, paddingHorizontal: 14, paddingVertical: 12, minHeight: 48, maxHeight: 140 }}
              />
              <Btn label="Send" icon="send" busy={busy} onPress={send} />
            </View>
          </View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}
