import { agesLabel, ApiError, type ConversationView } from '@whatbox/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '../../../lib/session';
import { Avatar, Btn, clockTime, ErrorText, fonts, Icon, Loading, Notice, Txt, useTheme } from '../../../ui/kit';
import { DeleteConversation } from '../../../ui/DeleteConversation';
import { ShareContact } from '../../../ui/ShareContact';
import { EmojiPanel, EmojiToggle, insertEmoji } from '../../../ui/EmojiPicker';
import { Translatable } from '../../../ui/Translatable';

export default function Conversation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, refreshUnread, onEvent } = useSession();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [c, setC] = useState<ConversationView | null>(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [emojis, setEmojis] = useState(false);
  const sel = useRef<{ start: number; end: number } | null>(null);
  const pick = (e: string) => { const r = insertEmoji(body, sel.current, e); setBody(r.text); sel.current = { start: r.cursor, end: r.cursor }; };
  const [error, setError] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [reporting, setReporting] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reported, setReported] = useState<Set<string>>(new Set());
  const scroll = useRef<any>(null);

  const loads = useRef({ asked: 0, shown: 0, saves: 0 });
  const [loadError, setLoadError] = useState<string | null>(null); // only shown while there is nothing to show yet

  const load = useCallback(async () => {
    const n = ++loads.current.asked;
    const saves = loads.current.saves;
    try {
      const v = await api.conversation(id);
      if (n < loads.current.shown) return; // a newer load already showed
      if (saves !== loads.current.saves) { load(); return; } // I sent or shared meanwhile, so this copy may be older
      loads.current.shown = n;
      setC(v); refreshUnread();
    } catch (e) { setLoadError(e instanceof ApiError ? e.message : 'Could not load.'); }
  }, [api, id, refreshUnread]);
  const saved = useCallback((v: ConversationView) => { loads.current.saves++; setC(v); }, []);
  useEffect(() => { load(); }, [load]);
  // While the conversation is open: a new message from this person, they started or stopped sharing contact info,
  // or the app came back and may have missed either.
  useEffect(() => onEvent((ev) => { if (ev.type === 'resync' || ((ev.type === 'message' || ev.type === 'contact') && ev.fromId === id)) load(); }), [onEvent, id, load]);
  useEffect(() => { setTimeout(() => scroll.current?.scrollToEnd({ animated: false }), 30); }, [c?.messages.length]);

  async function send() {
    if (!body.trim()) return;
    setBusy(true); setError(null);
    try { saved(await api.send(id, body)); setBody(''); sel.current = null; setEmojis(false); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not send.'); }
    finally { setBusy(false); }
  }

  if (!c) return loadError ? <View style={{ padding: 20 }}><Notice tone="error">{loadError}</Notice></View> : <Loading />;
  const other = c.other;
  const meetingTalk = c.messages.some((m) => /coffee|meet|dinner|drink|weekend/i.test(m.body));

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={insets.top}>
      <View style={{ flex: 1, maxWidth: 760, width: '100%', alignSelf: 'center', backgroundColor: t.ground }}>
        <View style={{ backgroundColor: t.surface, borderBottomWidth: 1, borderColor: t.line, paddingVertical: 10, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable accessibilityLabel="Back to messages" onPress={() => router.replace('/messages')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="back" size={24} color={t.ink} />
          </Pressable>
          <Pressable onPress={() => router.push(`/member/${other.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <Avatar photo={other.mainPhoto} size={42} />
            <View>
              <Txt bold size={17}>{other.displayName}, {agesLabel(other)}</Txt>
              <Txt size={13} color={other.online ? '#2F7A52' : t.sub}>{other.online ? 'Online now' : other.city}</Txt>
            </View>
          </Pressable>
          <Pressable accessibilityLabel="Conversation options" onPress={() => { setMenu(!menu); setDeleting(false); setSharing(false); }} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="dots" color={t.sub} />
          </Pressable>
        </View>
        {menu ? (
          <View style={{ backgroundColor: t.surface, borderBottomWidth: 1, borderColor: t.line, padding: 12, gap: 8, flexDirection: 'row', flexWrap: 'wrap' }}>
            <Btn size="sm" kind="secondary" label="View profile" onPress={() => router.push(`/member/${other.id}`)} />
            {!c.contactShared.me ? <Btn size="sm" kind="secondary" label="Share contact info" onPress={() => { setMenu(false); setSharing(true); }} /> : null}
            {c.messages.length ? <Btn size="sm" kind="secondary" label="Delete conversation" onPress={() => { setMenu(false); setDeleting(true); }} /> : null}
            <Btn size="sm" kind="danger" label="Block" onPress={async () => { await api.block(other.id, true); router.replace('/messages'); }} />
          </View>
        ) : null}
        {deleting ? <DeleteConversation otherId={other.id} name={other.displayName} onCancel={() => setDeleting(false)} onDeleted={() => router.replace('/messages')} /> : null}

        <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 10 }}>
          {c.messages.map((m) => (
            <View key={m.id} style={{ alignSelf: m.fromMe ? 'flex-end' : 'flex-start', maxWidth: '78%', gap: 4 }}>
              <View style={{
                backgroundColor: m.fromMe ? (m.held ? '#8FA9A5' : t.accent) : m.sealed ? t.ground : t.surface, borderWidth: m.fromMe ? 0 : m.fromVip ? 2 : 1, borderColor: m.fromVip ? '#D9A43A' : t.line,
                borderStyle: m.sealed ? 'dashed' : 'solid',
                borderRadius: 18, borderBottomRightRadius: m.fromMe ? 6 : 18, borderBottomLeftRadius: m.fromMe ? 18 : 6, paddingHorizontal: 14, paddingVertical: 10,
              }}>
                {m.fromVip ? <Txt size={11} bold color="#A8740F">★ VIP MEMBER</Txt> : null}
                <Translatable text={m.body} lang={m.lang} load={() => api.translate({ messageId: m.id })}>
                  {(body) => <Txt size={15} color={m.fromMe ? '#FFFFFF' : m.sealed ? t.sub : t.ink}>{m.sealed ? '🔒 ' : ''}{body}</Txt>}
                </Translatable>
              </View>
              {m.notice ? <Txt size={12} sub style={{ textAlign: m.fromMe ? 'right' : 'left' }}>{m.notice}</Txt> : null}
              <View style={{ flexDirection: 'row', gap: 10, alignSelf: m.fromMe ? 'flex-end' : 'flex-start', alignItems: 'center' }}>
                <Txt size={11} sub>{m.fromMe && m.readAt ? `Read ${clockTime(m.readAt)}` : clockTime(m.at)}</Txt>
                {!m.fromMe && !m.sealed ? (
                  reported.has(m.id) ? <Txt size={11} sub>Reported</Txt> : (
                    <Pressable accessibilityRole="button" accessibilityLabel="Report this message" onPress={() => { setReporting(reporting === m.id ? null : m.id); setReportReason(''); }} hitSlop={8}>
                      <Txt size={11} sub style={{ textDecorationLine: 'underline' }}>Report</Txt>
                    </Pressable>
                  )
                ) : null}
              </View>
              {reporting === m.id ? (
                <View style={{ backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, borderRadius: 12, padding: 12, gap: 8 }}>
                  <Txt bold size={14}>Report this message</Txt>
                  <Txt sub size={13}>Our safety team will see it with your report. {other.displayName} won't know who reported it.</Txt>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {['Asked for money', 'Pushing to another app', 'Rude or abusive', 'Spam', 'Seems fake'].map((r) => (
                      <Btn key={r} size="sm" kind={reportReason === r ? 'primary' : 'secondary'} label={r} onPress={() => setReportReason(r)} />
                    ))}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Btn size="sm" kind="danger" label="Send report" disabled={!reportReason} onPress={async () => {
                      try { await api.report(other.id, reportReason, { messageId: m.id }); setReported(new Set([...reported, m.id])); setReporting(null); }
                      catch (e) { setError(e instanceof ApiError ? e.message : 'Could not send the report.'); }
                    }} />
                    <Btn size="sm" kind="secondary" label="Cancel" onPress={() => setReporting(null)} />
                  </View>
                </View>
              ) : null}
            </View>
          ))}
          {meetingTalk ? (
            <View style={{ marginTop: 6 }}>
              <Notice tone="warn" title="Meeting up? Stay safe.">Meet somewhere public and tell a friend. Never send money to someone you met here.</Notice>
            </View>
          ) : null}
        </ScrollView>

        <View style={{ backgroundColor: t.surface, borderTopWidth: 1, borderColor: t.line, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 14, gap: 8 }}>
          <ShareContact otherId={other.id} name={other.displayName} shared={c.contactShared} open={sharing} setOpen={setSharing} onChange={saved} />
          {c.lockReason ? (
            <View style={{ gap: 8 }}>
              <Notice tone="warn" icon="lock">{c.lockReason}</Notice>
              <Btn size="sm" label="See membership levels" style={{ alignSelf: 'flex-start' }} onPress={() => router.push('/me?tab=settings')} />
            </View>
          ) : (
            <>
              {emojis ? <EmojiPanel onPick={pick} /> : null}
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
                <EmojiToggle open={emojis} onPress={() => setEmojis(!emojis)} />
                <TextInput
                  onSelectionChange={(e: any) => { sel.current = e.nativeEvent.selection; }}
                  value={body} onChangeText={setBody} placeholder="Write a message" placeholderTextColor="#8C948F" multiline accessibilityLabel="Message"
                  onKeyPress={(e: any) => { if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter' && !e.nativeEvent.shiftKey) { e.preventDefault(); send(); } }}
                  style={[{ flex: 1, fontFamily: fonts(t).body, fontSize: 16, color: t.ink, minHeight: 46, maxHeight: 120, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 23, borderWidth: 1.5, borderColor: '#CFC7BB' }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]}
                />
                <Pressable accessibilityLabel="Send" disabled={busy} onPress={send} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.6 : 1 }}>
                  <Icon name="send" size={20} color="#FFFFFF" stroke={2.2} />
                </Pressable>
              </View>
              <ErrorText error={error} />
            </>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
