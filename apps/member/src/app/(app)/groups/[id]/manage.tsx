// Moderator tools for one group: join requests, announcements, events, and members.
import { ApiError, GROUP_MOD_NUDGE_DAYS, GROUP_MOD_STEP_DOWN_DAYS, type GroupJoinRequest, type GroupRosterRow, type GroupView } from '@whatbox/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSession } from '../../../../lib/session';
import { Avatar, Badge, Btn, Card, Check, ErrorText, Field, H, Icon, Loading, Notice, relTime, Segmented, Txt, useTheme } from '../../../../ui/kit';

type Section = 'requests' | 'post' | 'event' | 'members';

export default function ManageGroup() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useSession();
  const t = useTheme();
  const [g, setG] = useState<GroupView | null>(null);
  const [section, setSection] = useState<Section>('requests');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api.group(id).then(setG).catch((x) => setError(x instanceof ApiError ? x.message : 'Could not load.')); }, [api, id]);
  if (!g) return error ? <View style={{ padding: 24 }}><Notice tone="error">{error}</Notice></View> : <Loading />;
  if (!g.isModerator) return <View style={{ padding: 24 }}><Notice tone="error">Only this group&apos;s moderators can open this page.</Notice></View>;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 56 }}>
      <View style={{ maxWidth: 820, width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16, gap: 18 }}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace(`/groups/${id}`))} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' }}>
          <Icon name="back" size={18} color={t.accent} stroke={2.2} />
          <Txt bold size={15} color={t.accent}>{g.name}</Txt>
        </Pressable>
        <H size={28}>Moderator tools</H>
        <Segmented value={section} onChange={setSection} options={[
          { value: 'requests', label: g.pendingRequests ? `Requests (${g.pendingRequests})` : 'Requests' },
          { value: 'post', label: 'Announce' },
          { value: 'event', label: 'Event' },
          { value: 'members', label: 'Members' },
        ]} />
        {section === 'requests' ? <Requests id={id} onCount={(n) => setG({ ...g, pendingRequests: n })} /> : null}
        {section === 'post' ? <Announce id={id} onDone={setG} /> : null}
        {section === 'event' ? <EventForm id={id} onDone={(v) => { setG(v); router.push(`/groups/${id}`); }} /> : null}
        {section === 'members' ? <Roster id={id} organizer={g.myRole === 'owner'} /> : null}
      </View>
    </ScrollView>
  );
}

function Requests({ id, onCount }: { id: string; onCount: (n: number) => void }) {
  const { api } = useSession();
  const [rows, setRows] = useState<GroupJoinRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => api.groupRequests(id).then(setRows).catch((x) => setError(x?.message ?? 'Could not load.')), [api, id]);
  useEffect(() => { load(); }, [load]);
  const decide = async (memberId: string, d: 'approve' | 'decline') => {
    try { const r = await api.decideGroupRequest(id, memberId, d); setRows(r); onCount(r.length); } catch (x) { setError(x instanceof ApiError ? x.message : 'Could not save.'); }
  };
  if (!rows) return <Loading />;
  return (
    <View style={{ gap: 12 }}>
      <ErrorText error={error} />
      {rows.length === 0 ? <Notice tone="success" icon="check">No requests waiting.</Notice> : rows.map((r) => (
        <Card key={r.memberId} style={{ gap: 10 }}>
          <Pressable accessibilityRole="link" onPress={() => router.push(`/member/${r.memberId}`)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Avatar photo={r.mainPhoto} size={48} />
            <View style={{ flex: 1 }}>
              <Txt bold>{r.displayName}, {r.age}</Txt>
              <Txt sub size={14}>{r.city} · asked {relTime(r.at)}</Txt>
            </View>
          </Pressable>
          {r.answers.map((a, i) => (
            <View key={i} style={{ gap: 2 }}>
              <Txt sub size={13}>{a.question}</Txt>
              <Txt size={15}>{a.answer}</Txt>
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn flex label="Let them in" onPress={() => decide(r.memberId, 'approve')} />
            <Btn flex kind="secondary" label="Decline" onPress={() => decide(r.memberId, 'decline')} />
          </View>
        </Card>
      ))}
    </View>
  );
}

function Announce({ id, onDone }: { id: string; onDone: (g: GroupView) => void }) {
  const { api } = useSession();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  return (
    <Card style={{ gap: 12 }}>
      <Txt sub size={14}>Announcements go to everyone in the group, free members included. Leave contact details out: members can message you on the site.</Txt>
      <Field label="Announcement" value={body} onChangeText={(v) => { setBody(v); setSent(false); }} multiline maxLength={2000} style={{ minHeight: 120 }} />
      <ErrorText error={error} />
      {sent ? <Notice tone="success" icon="check">Posted.</Notice> : null}
      <Btn label="Post announcement" busy={busy} onPress={async () => {
        setBusy(true); setError(null);
        try { onDone(await api.postGroupAnnouncement(id, body)); setBody(''); setSent(true); } catch (x) { setError(x instanceof ApiError ? x.message : 'Could not post.'); } finally { setBusy(false); }
      }} />
    </Card>
  );
}

function EventForm({ id, onDone }: { id: string; onDone: (g: GroupView) => void }) {
  const { api } = useSession();
  const [f, setF] = useState({ title: '', date: '', time: '19:00', venue: '', address: '', city: '', region: '', summary: '', details: '', price: 'Free', online: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <Card style={{ gap: 12 }}>
      <Txt sub size={14}>Only this group&apos;s members see the event. The street address shows only to members who say they&apos;re going.</Txt>
      <Field label="Title" value={f.title} onChangeText={set('title')} placeholder="Bowling night" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Date" value={f.date} onChangeText={set('date')} placeholder="2026-12-12" /></View>
        <View style={{ flex: 1 }}><Field label="Start time" value={f.time} onChangeText={set('time')} placeholder="19:00" /></View>
      </View>
      <Check label="Online event" value={f.online} onChange={(v) => setF({ ...f, online: v })} />
      {!f.online ? (
        <>
          <Field label="Place name" value={f.venue} onChangeText={set('venue')} placeholder="Main Event Bowling" />
          <Field label="Street address (going members only)" value={f.address} onChangeText={set('address')} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 2 }}><Field label="City" value={f.city} onChangeText={set('city')} /></View>
            <View style={{ flex: 1 }}><Field label="State" value={f.region} onChangeText={set('region')} /></View>
          </View>
        </>
      ) : null}
      <Field label="One-line summary" value={f.summary} onChangeText={set('summary')} maxLength={200} />
      <Field label="Details" value={f.details} onChangeText={set('details')} multiline style={{ minHeight: 100 }} />
      <Field label="Price" value={f.price} onChangeText={set('price')} />
      <ErrorText error={error} />
      <Btn label="Post event" busy={busy} onPress={async () => {
        setBusy(true); setError(null);
        const starts = new Date(`${f.date}T${f.time || '19:00'}`);
        if (isNaN(starts.getTime())) { setError('Enter the date as YYYY-MM-DD and the time as HH:MM.'); setBusy(false); return; }
        try {
          onDone(await api.saveGroupEvent(id, {
            title: f.title, startsAt: starts.toISOString(), timezone: tz, online: f.online, venue: f.venue, address: f.address,
            city: f.city, region: f.region, country: 'US', summary: f.summary, details: f.details, price: f.price,
          }));
        } catch (x) { setError(x instanceof ApiError ? x.message : 'Could not save.'); } finally { setBusy(false); }
      }} />
    </Card>
  );
}

function Roster({ id, organizer }: { id: string; organizer: boolean }) {
  const { api } = useSession();
  const [rows, setRows] = useState<GroupRosterRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api.groupRoster(id).then(setRows).catch((x) => setError(x?.message ?? 'Could not load.')); }, [api, id]);
  if (!rows) return error ? <Notice tone="error">{error}</Notice> : <Loading />;
  const run = async (fn: () => Promise<GroupRosterRow[]>) => {
    setError(null);
    try { setRows(await fn()); } catch (x) { setError(x instanceof ApiError ? x.message : 'Could not save.'); }
  };
  return (
    <Card style={{ gap: 12 }}>
      <Txt sub size={14}>
        {`${rows.length} member${rows.length === 1 ? '' : 's'}. Only moderators see this list. `}
        {organizer ? 'You can make any member a moderator. ' : 'The organizer chooses moderators. '}
        {`Moderators who don't let anyone in, post or take anything down for ${GROUP_MOD_STEP_DOWN_DAYS} days go back to being members.`}
      </Txt>
      <ErrorText error={error} />
      {rows.map((r) => (
        <View key={r.memberId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Avatar photo={r.mainPhoto} size={36} />
          <Pressable accessibilityRole="link" style={{ flex: 1, minWidth: 140 }} onPress={() => router.push(`/member/${r.memberId}`)}>
            <Txt bold>{r.displayName}</Txt>
            {r.role !== 'member' && (r.quietDays ?? 0) >= GROUP_MOD_NUDGE_DAYS ? <Txt sub size={13}>{`No moderation in ${r.quietDays} days`}</Txt> : null}
          </Pressable>
          {r.role !== 'member' ? <Badge label={r.role === 'owner' ? 'Organizer' : 'Moderator'} /> : null}
          {organizer && r.role === 'member' ? <Btn size="sm" kind="secondary" label="Make moderator" onPress={() => run(() => api.setGroupModerator(id, r.memberId, true))} /> : null}
          {organizer && r.role === 'moderator' ? <Btn size="sm" kind="ghost" label="Make member" onPress={() => run(() => api.setGroupModerator(id, r.memberId, false))} /> : null}
          {r.role === 'member' || (organizer && r.role === 'moderator') ? <Btn size="sm" kind="ghost" label="Remove" onPress={() => run(() => api.removeGroupMember(id, r.memberId))} /> : null}
        </View>
      ))}
    </Card>
  );
}
