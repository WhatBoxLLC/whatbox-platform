// Manage one group: join requests, members and moderators, chat, announcements, events, and the group's page.
// Organizer > moderators. Site admins (Owner Admin) can do all of this too, and their changes win.
import { ApiError, GROUP_COLORS, GROUP_MOD_NUDGE_DAYS, GROUP_MOD_STEP_DOWN_DAYS, type GroupChat, type GroupJoinRequest, type GroupRosterRow, type GroupView, type HiddenChatPost } from '@whatbox/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSession } from '../../../../lib/session';
import { Avatar, Badge, Btn, Card, Check, Chip, ErrorText, Field, H, Icon, Loading, Notice, relTime, Txt, useTheme } from '../../../../ui/kit';
import { GroupLogoPicker } from '../../../../ui/GroupLogo';
import { DatePick, DurationPick, RegionPick, TimePick } from '../../../../ui/DateTimePick';
import { SaveState } from '../../../../ui/unsaved';
import { VET_LEGEND, VetFlags } from '../../../../ui/VetFlags';

type Section = 'requests' | 'members' | 'chat' | 'post' | 'event' | 'page';

export default function ManageGroup() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useSession();
  const t = useTheme();
  const [g, setG] = useState<GroupView | null>(null);
  const params = useLocalSearchParams<{ section?: string }>();
  const [section, setSection] = useState<Section>((['requests', 'members', 'chat', 'post', 'event', 'page'] as Section[]).includes(params.section as Section) ? (params.section as Section) : 'requests');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api.group(id).then(setG).catch((x) => setError(x instanceof ApiError ? x.message : 'Could not load.')); }, [api, id]);
  if (!g) return error ? <View style={{ padding: 24 }}><Notice tone="error">{error}</Notice></View> : <Loading />;
  if (!g.isModerator) return <View style={{ padding: 24 }}><Notice tone="error">Only this group&apos;s organizer and moderators can open this page.</Notice></View>;
  const organizer = g.myRole === 'owner';
  const sections: { value: Section; label: string }[] = [
    { value: 'requests', label: g.pendingRequests ? `Join requests (${g.pendingRequests})` : 'Join requests' },
    { value: 'members', label: 'Members & moderators' },
    { value: 'chat', label: 'Chat' },
    { value: 'post', label: 'Announcement' },
    { value: 'event', label: 'New event' },
    { value: 'page', label: 'Group page & look' },
  ];

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 56 }}>
      <View style={{ maxWidth: 820, width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16, gap: 18 }}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace(`/groups/${id}`))} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' }}>
          <Icon name="back" size={18} color={t.accent} stroke={2.2} />
          <Txt bold size={15} color={t.accent}>{g.name}</Txt>
        </Pressable>
        <View style={{ gap: 4 }}>
          <H size={28}>Manage group</H>
          <Txt sub size={14}>{organizer ? 'You are the organizer. You choose the moderators and can change everything here.' : 'You are a moderator. The organizer and the site admins can change your role.'}</Txt>
          <Pressable accessibilityRole="link" onPress={() => router.push('/groups/guide?for=organizers')} style={{ alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' }}>
            <Txt bold size={14} color={t.accent}>Read the guide for organizers and moderators</Txt>
          </Pressable>
        </View>
        <View role="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {sections.map((s) => <Chip key={s.value} label={s.label} selected={section === s.value} onPress={() => setSection(s.value)} />)}
        </View>
        {section === 'requests' ? <Requests id={id} onCount={(n) => setG({ ...g, pendingRequests: n })} /> : null}
        {section === 'post' ? <Announce id={id} onDone={setG} /> : null}
        {section === 'event' ? <EventForm id={id} onDone={(v) => { setG(v); router.push(`/groups/${id}`); }} /> : null}
        {section === 'members' ? <Roster id={id} organizer={organizer} /> : null}
        {section === 'chat' ? <><ChatPosts id={id} organizer={organizer} /><HiddenPosts id={id} organizer={organizer} /></> : null}
        {section === 'page' ? <PageForm g={g} organizer={organizer} onDone={setG} /> : null}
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
      {rows.length ? <Txt sub size={14}>{VET_LEGEND}</Txt> : null}
      {rows.length === 0 ? <Notice tone="success" icon="check">No requests waiting.</Notice> : rows.map((r) => (
        <Card key={r.memberId} style={{ gap: 10 }}>
          <Pressable accessibilityRole="link" onPress={() => router.push(`/member/${r.memberId}`)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Avatar photo={r.mainPhoto} size={48} />
            <View style={{ flex: 1 }}>
              <Txt bold>{r.displayName}, {r.age}</Txt>
              <Txt sub size={14}>{r.city} · asked {relTime(r.at)}</Txt>
              {r.hiddenFromGroups ? <Txt sub size={13}>Hidden from groups right now. They&apos;ll see the group once they turn Groups back on.</Txt> : null}
            </View>
          </Pressable>
          <VetFlags flags={r.vetting ?? []} />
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
      <Btn label="Post announcement" busy={busy} disabled={!body.trim()} onPress={async () => {
        setBusy(true); setError(null);
        try { onDone(await api.postGroupAnnouncement(id, body)); setBody(''); setSent(true); } catch (x) { setError(x instanceof ApiError ? x.message : 'Could not post.'); } finally { setBusy(false); }
      }} />
    </Card>
  );
}

const todayYmd = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function EventForm({ id, onDone }: { id: string; onDone: (g: GroupView) => void }) {
  const { api } = useSession();
  const [hours, setHours] = useState(2);
  const [f, setF] = useState({ title: '', date: '', time: '19:00', venue: '', address: '', city: '', region: '', country: 'US', summary: '', details: '', price: 'Free', online: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <Card style={{ gap: 12 }}>
      <Txt sub size={14}>Only this group&apos;s members see the event. The street address shows only to members who say they&apos;re going.</Txt>
      <Field label="Title" value={f.title} onChangeText={set('title')} placeholder="Bowling night" />
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 220 }}><DatePick label="Date" value={f.date} onChange={set('date')} min={todayYmd()} /></View>
        <View style={{ flex: 1, minWidth: 220 }}><TimePick label="Start time" value={f.time} onChange={set('time')} /></View>
      </View>
      <DurationPick value={hours} onChange={setHours} />
      <Check label="Online event" value={f.online} onChange={(v) => setF({ ...f, online: v })} />
      {!f.online ? (
        <>
          <Field label="Place name" value={f.venue} onChangeText={set('venue')} placeholder="Main Event Bowling" />
          <Field label="Street address (going members only)" value={f.address} onChangeText={set('address')} />
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            <View style={{ flex: 1, minWidth: 200 }}><Field label="City" value={f.city} onChangeText={set('city')} /></View>
            <View style={{ flex: 1, minWidth: 220 }}><RegionPick value={f.region} country={f.country} onChange={(region, country) => setF({ ...f, region, country: country || f.country })} /></View>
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
        if (!f.date || isNaN(starts.getTime())) { setError('Pick the date and start time.'); setBusy(false); return; }
        try {
          onDone(await api.saveGroupEvent(id, {
            title: f.title, startsAt: starts.toISOString(), endsAt: new Date(starts.getTime() + hours * 3600_000).toISOString(), timezone: tz, online: f.online, venue: f.venue, address: f.address,
            city: f.city, region: f.region, country: f.country, summary: f.summary, details: f.details, price: f.price,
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
            {r.role === 'moderator' && (r.quietDays ?? 0) >= GROUP_MOD_NUDGE_DAYS ? <Txt sub size={13}>{`No moderation in ${r.quietDays} days`}</Txt> : null}
            {r.hiddenFromGroups ? <Txt sub size={13}>Hidden from groups: other members don&apos;t see them until they turn Groups back on.</Txt> : null}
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

function ChatPosts({ id, organizer }: { id: string; organizer: boolean }) {
  const { api } = useSession();
  const [chat, setChat] = useState<GroupChat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => api.groupChat(id).then(setChat).catch((x) => setError(x?.message ?? 'Could not load.')), [api, id]);
  useEffect(() => { load(); }, [load]);
  if (!chat) return error ? <Notice tone="error">{error}</Notice> : <Loading />;
  const posts = [...chat.posts].reverse();
  return (
    <Card style={{ gap: 12 }}>
      <Txt sub size={14}>Take down anything that breaks the rules. Posts with contact details, sexual, hateful or scam wording are hidden before the group sees them, and repeat tries pause that member&apos;s chat for 7 days automatically.{organizer ? '' : ' Only the organizer or a site admin can remove the organizer’s posts.'}</Txt>
      <Btn kind="secondary" icon="chat" label="Open the chat" style={{ alignSelf: 'flex-start' }} onPress={() => router.push(`/groups/${id}/chat`)} />
      <ErrorText error={error} />
      {posts.length === 0 ? <Txt sub>No chat posts yet.</Txt> : posts.slice(0, 50).map((p) => (
        <View key={p.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <Avatar photo={p.author.mainPhoto} size={32} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt bold size={14}>{p.mine ? 'You' : p.author.displayName}<Txt sub size={12}>{`  ${relTime(p.at)}`}</Txt></Txt>
            <Txt size={15}>{p.body}</Txt>
          </View>
          {p.mine || organizer || p.author.role !== 'owner' ? (
            <Btn size="sm" kind="ghost" label="Remove" onPress={async () => {
              setError(null);
              try { await api.removeGroupPost(id, p.id); await load(); } catch (x) { setError(x instanceof ApiError ? x.message : 'Could not remove.'); }
            }} />
          ) : null}
        </View>
      ))}
    </Card>
  );
}

/** Who had chat posts hidden in the last 30 days, so moderators can see who is misusing the chat and take them out. */
function HiddenPosts({ id, organizer }: { id: string; organizer: boolean }) {
  const { api } = useSession();
  const t = useTheme();
  const [posts, setPosts] = useState<HiddenChatPost[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const load = useCallback(() => api.groupHiddenPosts(id).then(setPosts).catch((x) => setError(x?.message ?? 'Could not load.')), [api, id]);
  useEffect(() => { load(); }, [load]);
  if (!posts) return error ? <Notice tone="error">{error}</Notice> : <Loading />;
  const people = [...new Set(posts.map((p) => p.memberId))].map((mid) => ({ memberId: mid, posts: posts.filter((p) => p.memberId === mid) }));
  return (
    <Card style={{ gap: 12 }}>
      <H size={18} level={2}>Hidden posts</H>
      <Txt sub size={14}>Posts the chat rules kept from the group in the last 30 days. Contact details are blanked out. The site admins review these people too and can suspend them or remove them from the site.</Txt>
      {note ? <Notice tone="success" icon="check">{note}</Notice> : null}
      <ErrorText error={error} />
      {people.length === 0 ? <Txt sub>Nothing hidden. 🎉</Txt> : people.map((x) => (
        <View key={x.memberId} style={{ gap: 6, paddingTop: 10, borderTopWidth: 1, borderColor: t.line }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Pressable accessibilityRole="link" style={{ flex: 1, minWidth: 140 }} onPress={() => router.push(`/member/${x.memberId}`)}>
              <Txt bold>{x.posts[0].displayName}</Txt>
              <Txt sub size={13}>{x.posts.length === 1 ? '1 post hidden' : `${x.posts.length} posts hidden`}</Txt>
            </Pressable>
            {x.posts[0].authorRole === 'member' || (organizer && x.posts[0].authorRole === 'moderator') ? <Btn size="sm" kind="secondary" label="Remove from group" onPress={async () => {
              setError(null); setNote(null);
              try { await api.removeGroupMember(id, x.memberId); setNote(`${x.posts[0].displayName} was removed from the group.`); await load(); }
              catch (e) { setError(e instanceof ApiError ? e.message : 'Could not remove.'); }
            }} /> : x.posts[0].authorRole ? null : <Badge label="No longer in the group" />}
          </View>
          {x.posts.slice(0, 5).map((p) => (
            <View key={p.id} style={{ backgroundColor: t.ground, borderRadius: 10, padding: 10, gap: 4 }}>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                {p.reasons.map((r) => <Badge key={r} label={r} />)}
                <Txt sub size={12}>{relTime(p.at)}</Txt>
              </View>
              <Txt size={14} color={t.sub}>{p.body}</Txt>
            </View>
          ))}
        </View>
      ))}
    </Card>
  );
}

function PageForm({ g, organizer, onDone }: { g: GroupView; organizer: boolean; onDone: (g: GroupView) => void }) {
  const { api } = useSession();
  const t = useTheme();
  const init = { name: g.name, summary: g.summary, description: g.description, meets: g.meets ?? '', website: g.website ?? '', questions: g.questions.join('\n'), color: g.color ?? '' };
  const [f, setF] = useState(init);
  const [orig, setOrig] = useState(JSON.stringify(init));
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(f) !== orig;
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  return (
    <Card style={{ gap: 12 }}>
      <Txt sub size={14}>{organizer ? 'This is what members see on the group page. If the group has a public page, the name, area and description show there too. Never name members.' : 'You can change the words. The organizer sets the name, logo, color, website and join questions.'}</Txt>
      <Field label="Group name" value={f.name} onChangeText={set('name')} maxLength={80} editable={organizer} hint={organizer ? 'Its web address stays the same, so links you shared keep working.' : undefined} />
      <Field label="One-line summary" value={f.summary} onChangeText={set('summary')} maxLength={200} />
      <Field label="About the group" value={f.description} onChangeText={set('description')} multiline style={{ minHeight: 160, textAlignVertical: 'top' }} hint="Separate paragraphs with a blank line." />
      <Field label="How often it meets (optional)" value={f.meets} onChangeText={set('meets')} placeholder="About twice a month" maxLength={80} />
      {organizer ? (
        <>
          <Field label="The group's own website (optional)" value={f.website} onChangeText={set('website')} placeholder="https://dfwfriends.org" autoCapitalize="none" />
          <Field label="Questions people answer when they ask to join (one per line, up to 3)" value={f.questions} onChangeText={set('questions')} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
          <GroupLogoPicker url={g.logoUrl} aspect={g.logoAspect} name={g.name} color={g.color}
            upload={async (uri, clean) => onDone(await api.setGroupLogo(g.id, uri, clean))}
            remove={async () => onDone(await api.setGroupLogo(g.id, null, false))} />
          <View style={{ gap: 8 }}>
            <Txt bold size={15}>Color</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {[{ value: '', label: 'Site color' }, ...GROUP_COLORS.filter((c) => c.value.toLowerCase() !== t.accent.toLowerCase() || f.color === c.value)].map((c) => {
                const on = f.color === c.value;
                return (
                  <Pressable key={c.label} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={c.label} onPress={() => setF({ ...f, color: c.value })}
                    style={{ alignItems: 'center', gap: 4, minWidth: 56 }}>
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.value || t.accent, borderWidth: on ? 3 : 1, borderColor: on ? t.ink : t.line }} />
                    <Txt size={12} sub={!on} bold={on}>{c.label}</Txt>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </>
      ) : null}
      <ErrorText error={error} />
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <Btn label="Save" busy={busy} disabled={!dirty} onPress={async () => {
          setBusy(true); setError(null);
          try {
            const v = await api.updateGroupPage(g.id, organizer
              ? { name: f.name, summary: f.summary, description: f.description, meets: f.meets, website: f.website, questions: f.questions.split('\n'), color: f.color }
              : { summary: f.summary, description: f.description, meets: f.meets });
            onDone(v);
            const next = { name: v.name, summary: v.summary, description: v.description, meets: v.meets ?? '', website: v.website ?? '', questions: v.questions.join('\n'), color: v.color ?? '' };
            setF(next); setOrig(JSON.stringify(next)); setSaved(true);
          } catch (x) { setError(x instanceof ApiError ? x.message : 'Could not save.'); } finally { setBusy(false); }
        }} />
        <SaveState dirty={dirty} saved={saved} />
      </View>
    </Card>
  );
}
