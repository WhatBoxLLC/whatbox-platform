// Feedback to the site's team: questions, ideas and problems. The team's answers show here and arrive by email.
import { ApiError, FEEDBACK_MAX, FEEDBACK_TOPIC_LABEL, FEEDBACK_TOPICS, type FeedbackTopic, type FeedbackView } from '@whatbox/core';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSession } from '../../lib/session';
import { usDate } from '../../lib/dates';
import { Badge, Btn, Card, Chip, ErrorText, Field, H, Loading, Notice, relTime, Txt, useTheme } from '../../ui/kit';

export default function Feedback() {
  const { api, site, refreshMe } = useSession();
  const [list, setList] = useState<FeedbackView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    api.feedback().then((l) => { setList(l); refreshMe().catch(() => {}); }, () => setList([]));
  }, [api]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
      <View style={{ maxWidth: 680, width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 24, gap: 16 }}>
        <Btn size="sm" kind="secondary" icon="back" label="Back" style={{ alignSelf: 'flex-start' }} onPress={() => (router.canGoBack() ? router.back() : router.replace('/me?tab=settings'))} />
        <H size={30}>Feedback and questions</H>
        <Txt sub size={15}>{`Write to the ${site.name} team: a question, an idea, or something that isn't working. Only the site's team reads it, and we'll answer here and by email.`}</Txt>
        <Txt sub size={14}>To report a member, use Report on their profile or a message instead, so our safety team sees it right away.</Txt>
        {sent ? <Notice tone="success" icon="check">Thanks! Your message is with the team. You'll find our answer here, and we'll email you too.</Notice> : null}
        {sent
          ? <Btn size="sm" kind="secondary" icon="plus" label="Send another message" style={{ alignSelf: 'flex-start' }} onPress={() => setSent(false)} />
          : <NewFeedback onSent={(l) => { setList(l); setSent(true); setError(null); }} onError={setError} />}
        <ErrorText error={error} />
        {!list ? <Loading /> : list.map((f) => <Thread key={f.id} f={f} onChange={setList} />)}
      </View>
    </ScrollView>
  );
}

function NewFeedback({ onSent, onError }: { onSent: (l: FeedbackView[]) => void; onError: (e: string | null) => void }) {
  const { api } = useSession();
  const [topic, setTopic] = useState<FeedbackTopic | null>(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Card style={{ gap: 12 }}>
      <H size={18} level={2}>Send us a message</H>
      <View style={{ gap: 8 }}>
        <Txt bold size={15}>What's it about?</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {FEEDBACK_TOPICS.map((o) => <Chip key={o.value} label={o.label} selected={topic === o.value} onPress={() => setTopic(o.value)} />)}
        </View>
      </View>
      <Field label="Your message" value={body} onChangeText={setBody} multiline numberOfLines={5} maxLength={FEEDBACK_MAX} style={{ minHeight: 120, textAlignVertical: 'top' }} />
      <Btn label="Send to the team" icon="send" busy={busy} disabled={!topic || body.trim().length < 5} style={{ alignSelf: 'flex-start' }} onPress={async () => {
        setBusy(true); onError(null);
        try { onSent(await api.sendFeedback({ topic: topic!, body })); setBody(''); setTopic(null); }
        catch (e) { onError(e instanceof ApiError ? e.message : 'Could not send. Try again.'); }
        finally { setBusy(false); }
      }} />
    </Card>
  );
}

function Thread({ f, onChange }: { f: FeedbackView; onChange: (l: FeedbackView[]) => void }) {
  const { api, site } = useSession();
  const t = useTheme();
  const [reply, setReply] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = f.status === 'answered' ? 'Answered' : f.status === 'closed' ? 'Closed' : 'Waiting for the team';
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Txt bold size={16} style={{ flex: 1 }}>{FEEDBACK_TOPIC_LABEL[f.topic]} · {usDate(f.createdAt)}</Txt>
        {f.unread ? <Badge label="New reply" tone="alert" /> : null}
        <Badge label={status} tone={f.status === 'open' ? 'dark' : 'accent'} />
      </View>
      {f.notes.map((n) => (
        <View key={n.id} style={{ alignSelf: n.from === 'member' ? 'flex-end' : 'flex-start', maxWidth: '88%', backgroundColor: n.from === 'member' ? t.accentSoft : t.ground, borderRadius: 14, padding: 12, gap: 4 }}>
          <Txt bold size={13} color={n.from === 'member' ? t.accent : t.ink}>{n.from === 'member' ? 'You' : `${site.name} team`}</Txt>
          <Txt size={15}>{n.body}</Txt>
          <Txt sub size={12}>{relTime(n.at)}</Txt>
        </View>
      ))}
      {!open ? (
        <Btn size="sm" kind="secondary" icon="chat" label="Write back" style={{ alignSelf: 'flex-start' }} onPress={() => setOpen(true)} />
      ) : (
        <View style={{ gap: 8 }}>
          <Field label="Your reply" value={reply} onChangeText={setReply} multiline numberOfLines={3} maxLength={FEEDBACK_MAX} style={{ minHeight: 80, textAlignVertical: 'top' }} />
          <ErrorText error={error} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn size="sm" label="Send" icon="send" busy={busy} disabled={reply.trim().length < 5} onPress={async () => {
              setBusy(true); setError(null);
              try { onChange(await api.sendFeedback({ feedbackId: f.id, body: reply })); setReply(''); setOpen(false); }
              catch (e) { setError(e instanceof ApiError ? e.message : 'Could not send. Try again.'); }
              finally { setBusy(false); }
            }} />
            <Btn size="sm" kind="secondary" label="Cancel" onPress={() => { setOpen(false); setReply(''); }} />
          </View>
        </View>
      )}
    </Card>
  );
}
