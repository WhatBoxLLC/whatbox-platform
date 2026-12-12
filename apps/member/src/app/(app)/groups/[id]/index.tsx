// One regional group: about, asking to join, and for members its events, announcements and chat.
import { ApiError, type GroupView } from '@whatbox/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { useBilling } from '../../../../lib/billing';
import { usDate } from '../../../../lib/dates';
import { dateBlock, eventPlace, eventWhen } from '../../../../lib/events';
import { useSession } from '../../../../lib/session';
import { GroupBanner, GroupLogo, isWideLogo, useLogoAspect } from '../../../../ui/GroupLogo';
import { Avatar, Badge, Btn, Card, ErrorText, Field, H, Icon, Loading, Notice, relTime, Txt, useTheme, useWide } from '../../../../ui/kit';

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useSession();
  const billing = useBilling();
  const t = useTheme();
  const wide = useWide(900);
  const [g, setG] = useState<GroupView | null>(null);
  const logoAspect = useLogoAspect(g?.logoUrl, g?.logoAspect);
  const [answers, setAnswers] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { setG(await api.group(id)); } catch (x) { setError(x instanceof ApiError ? x.message : 'Could not load.'); }
  }, [api, id]);
  useEffect(() => { load(); }, [load]);
  if (!g) return error ? <View style={{ padding: 24 }}><Notice tone="error">{error}</Notice></View> : <Loading />;

  const act = async (fn: () => Promise<GroupView>) => {
    setBusy(true); setError(null);
    try { setG(await fn()); } catch (x) { setError(x instanceof ApiError ? x.message : 'Could not save.'); } finally { setBusy(false); }
  };
  const approved = g.myStatus === 'approved';

  const join = (
    <Card style={{ gap: 12 }}>
      {approved ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Badge label={g.isModerator ? (g.myRole === 'owner' ? 'Organizer' : 'Moderator') : 'Member'} tone="online" />
          </View>
          <Txt sub size={14}>Being in this group doesn&apos;t show on your profile.</Txt>
          {g.myRole !== 'owner' ? <Btn kind="ghost" size="sm" label="Leave group" busy={busy} onPress={() => act(() => api.leaveGroup(g.id))} /> : null}
        </>
      ) : g.myStatus === 'pending' ? (
        <>
          <H size={18} level={2}>Request sent</H>
          <Txt sub size={14}>A moderator will look at it soon. Nobody else can see that you asked.</Txt>
          <Btn kind="ghost" size="sm" label="Take back my request" busy={busy} onPress={() => act(() => api.leaveGroup(g.id))} />
        </>
      ) : g.retryAfter ? (
        <>
          <H size={18} level={2}>Request declined</H>
          <Txt sub size={14}>You can ask again after {usDate(g.retryAfter)}.</Txt>
        </>
      ) : (
        <>
          <H size={18} level={2}>Ask to join</H>
          <Txt sub size={14}>A moderator approves each request. Nobody else can see that you asked.</Txt>
          {g.questions.map((q, i) => (
            <Field key={i} label={q} value={answers[i] ?? ''} multiline maxLength={500}
              onChangeText={(v) => setAnswers((a) => { const n = [...a]; n[i] = v; return n; })} />
          ))}
          <Btn label="Send request" busy={busy} onPress={() => act(() => api.joinGroup(g.id, answers))} />
        </>
      )}
      <ErrorText error={error} />
    </Card>
  );

  const chat = approved ? (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="chat" size={20} color={t.accent} />
        <H size={18} level={2}>Group chat</H>
      </View>
      {g.chat.allowed ? (
        <>
          <Txt sub size={14}>{g.chatRecent ? `${g.chatRecent} post${g.chatRecent === 1 ? '' : 's'} this week.` : 'Quiet this week. Say hello.'}</Txt>
          <Btn label="Open chat" icon="chat" onPress={() => router.push(`/groups/${g.id}/chat`)} />
        </>
      ) : g.chat.pausedUntil ? (
        <Notice tone="warn" icon="lock" title="Chat paused">{`Your group chat is paused until ${usDate(g.chat.pausedUntil)} after repeated attempts to share contact details.`}</Notice>
      ) : (
        <>
          <Txt sub size={14}>{g.chatRecent ? `${g.chatRecent} post${g.chatRecent === 1 ? '' : 's'} this week. ` : ''}{g.chat.reason}</Txt>
          {g.chat.upgradeTo && billing.canPurchase ? <Btn label={`Upgrade to ${g.chat.upgradeTo}`} busy={busy} onPress={async () => { setBusy(true); try { await billing.upgrade('paid'); await load(); } finally { setBusy(false); } }} /> : null}
        </>
      )}
    </Card>
  ) : null;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 56 }}>
      <View style={{ maxWidth: 1000, width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16, gap: 18 }}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/groups'))} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' }}>
          <Icon name="back" size={18} color={t.accent} stroke={2.2} />
          <Txt bold size={15} color={t.accent}>All groups</Txt>
        </Pressable>
        <View style={{ backgroundColor: g.color ?? t.accent, borderRadius: 20, padding: 20, gap: 6 }}>
          {g.logoUrl && isWideLogo(logoAspect) ? <GroupBanner url={g.logoUrl} aspect={logoAspect!} name={g.name} /> : null}
          <View style={{ flexDirection: 'row', gap: 18, alignItems: 'center', marginTop: g.logoUrl && isWideLogo(logoAspect) ? 8 : 0 }}>
            {g.logoUrl && !isWideLogo(logoAspect) ? <GroupLogo url={g.logoUrl} aspect={logoAspect} size={wide ? 132 : 96} name={g.name} /> : null}
            <View style={{ flex: 1, gap: 6 }}>
              <H size={32} style={{ color: "#FFFFFF" }}>{g.name}</H>
              <Txt color="#FFFFFF">{g.area}{g.meets ? ` · ${g.meets}` : ''}</Txt>
            </View>
          </View>
          {g.isModerator ? (
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
              <Btn kind="secondary" icon="settings" label={g.pendingRequests ? `Manage group · ${g.pendingRequests} waiting` : 'Manage group'} onPress={() => router.push(`/groups/${g.id}/manage`)} />
              <Btn kind="secondary" label="Edit page and look" onPress={() => router.push(`/groups/${g.id}/manage?section=page`)} />
            </View>
          ) : null}
        </View>
        {g.isModerator && g.modStepDownAt ? (
          <Notice tone="warn" icon="settings" title="Still moderating?">{`You haven't moderated in a while. Review a request, post or plan an event by ${usDate(g.modStepDownAt)} to stay a moderator.`}</Notice>
        ) : null}
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 28, alignItems: 'flex-start' }}>
          <View style={{ flex: 3, width: '100%', gap: 16 }}>
            {g.summary ? <Txt size={17} bold>{g.summary}</Txt> : null}
            {g.description.split(/\n\s*\n/).filter(Boolean).map((p, i) => <Txt key={i}>{p}</Txt>)}
            {g.website ? (
              <Pressable accessibilityRole="link" onPress={() => Linking.openURL(g.website!)} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Icon name="globe" size={18} color={t.accent} />
                <Txt bold color={t.accent}>{g.website.replace(/^https:\/\//, '')}</Txt>
              </Pressable>
            ) : null}

            {approved ? (
              <>
                <Pressable accessibilityRole="link" onPress={() => router.push('/groups/guide')} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', alignSelf: 'flex-start' }}>
                  <Icon name="file" size={18} color={t.accent} />
                  <Txt bold color={t.accent}>How groups work</Txt>
                </Pressable>
                <H size={22} level={2}>Announcements</H>
                {g.announcements.length ? g.announcements.map((a) => (
                  <Card key={a.id} style={{ gap: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Avatar photo={a.author.mainPhoto} size={32} />
                      <Txt bold size={14}>{a.author.displayName}</Txt>
                      <Txt sub size={13}>{relTime(a.at)}</Txt>
                    </View>
                    {a.body.split(/\n\s*\n/).filter(Boolean).map((p, i) => <Txt key={i}>{p}</Txt>)}
                  </Card>
                )) : <Txt sub>No announcements yet.</Txt>}

                <H size={22} level={2}>Upcoming events</H>
                {g.events.length ? g.events.map((e) => {
                  const d = dateBlock(e);
                  return (
                    <Pressable key={e.id} accessibilityRole="link" accessibilityLabel={e.title} onPress={() => router.push(`/events/${e.id}`)}>
                      <Card style={{ flexDirection: 'row', gap: 14, opacity: e.status === 'cancelled' ? 0.7 : 1 }}>
                        <View style={{ width: 56, alignItems: 'center', paddingVertical: 6, borderRadius: 12, backgroundColor: t.accentSoft, alignSelf: 'flex-start' }}>
                          <Txt bold size={12} color={t.accent}>{d.month}</Txt>
                          <Txt bold size={22} color={t.accent}>{d.day}</Txt>
                        </View>
                        <View style={{ flex: 1, gap: 2 }}>
                          {e.status === 'cancelled' ? <Badge label="Cancelled" tone="alert" /> : e.myRsvp === 'going' ? <Badge label="You're going" tone="online" /> : null}
                          <H size={17} level={3}>{e.title}</H>
                          <Txt sub size={14}>{eventWhen(e)}</Txt>
                          <Txt sub size={14}>{eventPlace(e)} · {e.goingCount} going</Txt>
                        </View>
                      </Card>
                    </Pressable>
                  );
                }) : <Txt sub>Nothing planned yet.</Txt>}
              </>
            ) : (
              <Notice tone="info" icon="lock" title="Members only">Events, announcements and the chat open once a moderator lets you in.</Notice>
            )}
          </View>
          <View style={{ flex: 2, width: '100%', gap: 16 }}>
            {join}
            {chat}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
