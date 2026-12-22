import { agesLabel, ApiError, INCOME_KEY, type CoupleMix, DEFAULT_NOTIFY, DEFAULT_STRICT, GENDERS, placeLabel, type NotifyPrefs, type AccessRow, type Gender, type GroupSummary, type Member, type HiddenPrefs, type StrictPrefs } from '@whatbox/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { useBilling } from '../../lib/billing';
import { useSession } from '../../lib/session';
import { usDate } from '../../lib/dates';
import { FieldsEditor } from '../../ui/FieldsEditor';
import { IncomeToggle } from '../../ui/IncomeToggle';
import { CoupleBasics, CoupleFields, partnerDraft, partnerPatch, SeekingBoth, type PartnerDraft } from '../../ui/CoupleEditor';
import { Avatar, Badge, Btn, Card, ChipPicker, ErrorText, Field, H, Notice, relTime, Segmented, Toggle, Txt, useTheme } from '../../ui/kit';
import { LocationPicker, type PickedLocation } from '../../ui/LocationPicker';
import { AboutField, ABOUT_SHORT_ERROR, aboutShort } from '../../ui/AboutField';
import { DISTANCE_STEPS, distanceLabel } from '../../lib/distance';
import { memberLanguages, TIERS, type Tier, type TierPerms, type Units } from '@whatbox/core';
import { LanguagePicker } from '../../ui/LanguagePicker';
import { PhotoManager } from '../../ui/PhotoManager';
import { SecurityCard } from '../../ui/SecurityCard';
import { SaveBar } from '../../ui/unsaved';
import { IdCheckCard } from '../../ui/IdCheck';
import * as WebBrowser from 'expo-web-browser';

type Tab = 'profile' | 'photos' | 'access' | 'settings';
const NOTIFY_ROWS: [keyof NotifyPrefs, string][] = [
  ['messages', 'New messages'], ['matches', 'Mutual likes'], ['likes', 'Someone likes you'], ['photos', 'Photo approved or not approved'], ['access', 'Private photo requests and shares'],
];

export default function Me() {
  const { me, site } = useSession();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>((['profile', 'photos', 'access', 'settings'] as Tab[]).includes(params.tab as Tab) ? (params.tab as Tab) : 'profile');
  if (!me) return null;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
      <View style={{ maxWidth: 820, width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 24, gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar photo={me.photos.find((p) => p.kind === 'main')} size={64} />
          <View style={{ flex: 1 }}>
            <H size={28}>{me.member.displayName}</H>
            <Txt sub size={14}>{placeLabel(me.member)} · {site.membership.tiers[me.member.tier ?? 'free'].label} member</Txt>
          </View>
          <Btn size="sm" kind="secondary" icon="chat" label="Feedback" accessibilityLabel={`Send feedback or a question to the ${site.name} team`} onPress={() => router.push('/feedback')} />
        </View>
        {me.feedbackReplies ? (
          <Notice tone="success" icon="chat" title={`The ${site.name} team answered your feedback`}>
            <Btn size="sm" label="Read the reply" style={{ alignSelf: 'flex-start', marginTop: 6 }} onPress={() => router.push('/feedback')} />
          </Notice>
        ) : null}
        <Segmented<Tab> value={tab} onChange={setTab} options={[
          { value: 'profile', label: 'Profile' }, { value: 'photos', label: 'Photos' }, { value: 'access', label: 'Requests' }, { value: 'settings', label: 'Settings' },
        ]} />
        {tab === 'profile' && site.groups && !(site.hideOptions && me.member.hideFromGroups) ? <MyGroups /> : null}
        {tab === 'profile' ? <ProfileTab /> : null}
        {tab === 'photos' ? <Card><PhotoManager /></Card> : null}
        {tab === 'access' ? <AccessTab /> : null}
        {tab === 'settings' ? <SettingsTab /> : null}
      </View>
    </ScrollView>
  );
}

/** Groups I'm in, with Manage for the ones I organize or moderate. Hidden when the site has groups off. */
function MyGroups() {
  const { api } = useSession();
  const [list, setList] = useState<GroupSummary[] | null>(null);
  useEffect(() => { api.groups().then((l) => setList(l.filter((g) => g.myStatus === 'approved'))).catch(() => setList([])); }, [api]);
  if (!list) return null;
  return (
    <Card style={{ gap: 10 }}>
      <H size={18} level={2}>Your groups</H>
      {list.length === 0 ? <Txt sub size={14}>You aren&apos;t in a local group yet.</Txt> : list.map((g) => (
        <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Pressable accessibilityRole="link" style={{ flex: 1, minWidth: 160 }} onPress={() => router.push(`/groups/${g.id}`)}>
            <Txt bold>{g.name}</Txt>
            <Txt sub size={13}>{g.myRole === 'owner' ? 'Organizer' : g.myRole === 'moderator' ? 'Moderator' : 'Member'} · {g.area}</Txt>
          </Pressable>
          {g.myRole === 'owner' || g.myRole === 'moderator' ? <Btn size="sm" icon="settings" label="Manage group" onPress={() => router.push(`/groups/${g.id}/manage`)} /> : null}
        </View>
      ))}
      <Btn size="sm" kind="ghost" label="Find local groups" style={{ alignSelf: 'flex-start' }} onPress={() => router.push('/groups')} />
    </Card>
  );
}

/** One preference in its own box: the choice on top, its switches in a tinted footer so it's clear which switch belongs to which choice. */
function PrefGroup({ title, children, rules }: { title?: string; children: ReactNode; rules: ReactNode }) {
  const t = useTheme();
  return (
    <View role="group" aria-label={title} style={{ borderWidth: 1, borderColor: t.line, borderRadius: 14, overflow: 'hidden' }}>
      <View style={{ padding: 16, gap: 10 }}>
        {title ? <Txt bold size={16}>{title}</Txt> : null}
        {children}
      </View>
      {rules ? <View style={{ backgroundColor: t.ground, borderTopWidth: 1, borderTopColor: t.line, paddingHorizontal: 16, paddingVertical: 6, gap: 2 }}>{rules}</View> : null}
    </View>
  );
}

function ProfileTab() {
  const { api, me, setMe, site } = useSession();
  const m = me!.member;
  const [name, setName] = useState(m.displayName);
  const [about, setAbout] = useState(m.about);
  const [loc, setLoc] = useState<PickedLocation | null>(null);
  const [seeking, setSeeking] = useState<Gender[]>(m.seeking);
  const [ageMin, setAgeMin] = useState(String(m.ageMin));
  const [ageMax, setAgeMax] = useState(String(m.ageMax));
  const [miles, setMiles] = useState<number | null>(m.maxMiles === undefined ? 50 : m.maxMiles);
  const [strict, setStrict] = useState<StrictPrefs>({ ...DEFAULT_STRICT, ...m.strict });
  const [hidden, setHidden] = useState<HiddenPrefs>({ ...m.hiddenPrefs });
  const [showEvents, setShowEvents] = useState(!!m.showEvents);
  const [showIncome, setShowIncome] = useState(!!m.showIncome);
  const incomeToggle = <IncomeToggle fields={site.fields} value={showIncome} onChange={setShowIncome} />;
  const units = m.unitsResolved;
  const plural = (v: Gender) => GENDERS.find((g) => g.value === v)!.plural;
  const [fields, setFields] = useState<Member['fields']>(m.fields);
  const [kind, setKind] = useState<'single' | 'couple'>(m.kind ?? 'single');
  const [partner, setPartner] = useState<PartnerDraft>(partnerDraft(m.partner));
  const [seekingCouples, setSeekingCouples] = useState<CoupleMix[]>(m.seekingCouples ?? []);
  const [error, setError] = useState<string | null>(null);
  // Everything this form edits. The Save button is on only while it differs from what was last saved.
  const values = JSON.stringify([name, about, loc?.input ?? null, seeking, ageMin, ageMax, miles, strict, hidden, showEvents, showIncome, fields, kind, partner, seekingCouples]);
  const [savedValues, setSavedValues] = useState(values);
  const dirty = values !== savedValues;

  async function save(): Promise<boolean> {
    setError(null);
    if (aboutShort(about)) { setError(ABOUT_SHORT_ERROR); return false; }
    try {
      setMe(await api.updateMe({ displayName: name, about, ...(loc ? { location: loc.input } : {}), seeking, ageMin: Number(ageMin) || m.ageMin, ageMax: Number(ageMax) || m.ageMax, maxMiles: miles, strict, hiddenPrefs: hidden, showEvents, showIncome, fields,
        ...(site.couples ? { kind, seekingCouples, ...(kind === 'couple' ? { partner: partnerPatch(partner) } : {}) } : {}) }));
      setSavedValues(values);
      return true;
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); return false; }
  }

  return (
    <Card style={{ gap: 20 }}>
      {m.profileComplete && m.displayName ? (
        <View style={{ gap: 4 }}>
          <Txt bold size={14}>Display name</Txt>
          <Txt size={16}>{m.displayName}</Txt>
          <Txt sub size={13}>Your display name and birth year can't be changed once they're set. If one is wrong, the site's team can fix it for you.</Txt>
        </View>
      ) : <Field label="Display name" value={name} onChangeText={setName} maxLength={24} />}
      {site.couples ? <CoupleBasics kind={kind} onKind={setKind} partner={partner} onPartner={setPartner} yearLocked={m.profileComplete && !!m.partner?.birthYear} /> : null}
      <AboutField label={site.couples && kind === 'couple' ? 'About us' : 'About me'} value={about} onChange={setAbout} note="Contact details here are flagged for review." />
      <LocationPicker current={{ city: m.city, region: m.region, country: m.country, postal: m.postal }} onChange={setLoc} />
      <H size={18} level={2}>Who you want to meet</H>
      <Txt sub size={14} style={{ marginTop: -12 }}>Discover and Browse start from these. Each one is flexible unless you turn on its "Only show" switch: when you run out of people, we widen it a little and label those people.</Txt>
      <PrefGroup title="Looking for" rules={<>
        <Toggle label="Only show the people I picked" hint="Off: when you run out, we may suggest others and label them." value={strict.seeking} onChange={(v) => setStrict({ ...strict, seeking: v })} />
        <Toggle label="Hide on my profile" hint="Others won't see who you're looking for. It still decides who we suggest." value={!!hidden.seeking} onChange={(v) => setHidden({ ...hidden, seeking: v })} />
      </>}>
        {site.couples ? <SeekingBoth seeking={seeking} onSeeking={setSeeking} couples={seekingCouples} onCouples={setSeekingCouples} /> : (
          <ChipPicker multi options={GENDERS.map((g) => g.plural)} value={seeking.map(plural)}
            onChange={(ls: string[]) => ls.length && setSeeking(ls.map((l) => GENDERS.find((g) => g.plural === l)!.value))} />
        )}
      </PrefGroup>
      <PrefGroup title="Ages" rules={<>
        <Toggle label="Only show this age range" hint="Off: when you run out, we may suggest people a little older or younger and label them." value={strict.age} onChange={(v) => setStrict({ ...strict, age: v })} />
        <Toggle label="Hide on my profile" hint="Others won't see your age range. It still decides who we suggest." value={!!hidden.ages} onChange={(v) => setHidden({ ...hidden, ages: v })} />
      </>}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}><Field label="From" value={ageMin} onChangeText={(v) => setAgeMin(v.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" /></View>
          <View style={{ flex: 1 }}><Field label="To" value={ageMax} onChangeText={(v) => setAgeMax(v.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" /></View>
        </View>
      </PrefGroup>
      <PrefGroup title="Distance" rules={miles === null ? null : (
        <Toggle label={`Only show people within ${distanceLabel(miles, units).replace(" ", "\u00A0")}`} hint="Off: when you run out, we may suggest people a bit farther away and label them." value={strict.distance} onChange={(v) => setStrict({ ...strict, distance: v })} />
      )}>
        <ChipPicker options={DISTANCE_STEPS.map((d) => distanceLabel(d, units))} value={distanceLabel(miles, units)}
          onChange={(l: string) => setMiles(DISTANCE_STEPS.find((d) => distanceLabel(d, units) === l)!)} />
      </PrefGroup>
      <H size={18} level={2}>Events</H>
      <PrefGroup rules={null}>
        <Toggle label="Show events I'm going to on my profile" hint="Off by default. When on, other members see the site events you're going to or went to, and you're listed on those events." value={showEvents} onChange={setShowEvents} />
      </PrefGroup>
      <H size={18} level={2}>About you on {site.name}</H>
      {site.couples ? <CoupleFields fields={site.fields} value={fields} onChange={setFields} kind={kind} partner={partner} onPartner={setPartner} after={{ [INCOME_KEY]: incomeToggle }} /> : <FieldsEditor fields={site.fields} value={fields} onChange={setFields} after={{ [INCOME_KEY]: incomeToggle }} />}
      <ErrorText error={error} />
      <SaveBar label="Save changes" size="md" dirty={dirty} values={values} onSave={save}
        extra={<Btn label="View as others see me" icon="eye" kind="secondary" disabled={!m.profileComplete} onPress={() => router.push('/member/me')} />} />
      <Txt sub size={13}>Save first: the preview shows your saved profile.</Txt>
    </Card>
  );
}

function AccessTab() {
  const { api } = useSession();
  const t = useTheme();
  const [lists, setLists] = useState<{ incoming: AccessRow[]; outgoing: AccessRow[] } | null>(null);
  const load = useCallback(() => api.privateAccess().then(setLists), [api]);
  useEffect(() => { load(); }, [load]);
  if (!lists) return null;
  const label = { requested: 'Waiting', granted: 'Can see your private photos', denied: 'Declined', revoked: 'Access revoked' } as const;
  const outLabel = { requested: 'Request sent', granted: 'Shared with you', denied: 'Not shared', revoked: 'No longer shared' } as const;
  const row = (r: AccessRow, actions: React.ReactNode, status: string) => (
    <View key={r.member.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderColor: t.line, flexWrap: 'wrap' }}>
      <Pressable onPress={() => router.push(`/member/${r.member.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 180 }}>
        <Avatar photo={r.member.mainPhoto} size={48} />
        <View>
          <Txt bold>{r.member.displayName}, {agesLabel(r.member)}</Txt>
          <Txt sub size={13}>{status} · {relTime(r.updatedAt)}</Txt>
        </View>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8 }}>{actions}</View>
    </View>
  );
  return (
    <View style={{ gap: 16 }}>
      <Card style={{ gap: 4 }}>
        <H size={18} level={2}>Requests to see your private photos</H>
        <Txt sub size={14} style={{ marginBottom: 8 }}>You decide who sees them, and you can revoke access any time.</Txt>
        {lists.incoming.length === 0 ? <Txt sub>No requests yet.</Txt> : lists.incoming.map((r) => row(r, (
          <>
            {r.status !== 'granted' ? <Btn size="sm" label="Approve" onPress={async () => setLists(await api.decideAccess(r.member.id, 'grant'))} /> : null}
            {r.status === 'requested' ? <Btn size="sm" kind="secondary" label="Decline" onPress={async () => setLists(await api.decideAccess(r.member.id, 'deny'))} /> : null}
            {r.status === 'granted' ? <Btn size="sm" kind="danger" label="Revoke" onPress={async () => setLists(await api.decideAccess(r.member.id, 'revoke'))} /> : null}
          </>
        ), label[r.status]))}
      </Card>
      <Card style={{ gap: 4 }}>
        <H size={18} level={2}>Your requests</H>
        {lists.outgoing.length === 0 ? <Txt sub>You haven't asked anyone yet.</Txt> : lists.outgoing.map((r) => row(r, r.status === 'granted' ? <Badge label="Unlocked" /> : null, outLabel[r.status]))}
      </Card>
    </View>
  );
}

function MembershipCard() {
  const { me, site } = useSession();
  const billing = useBilling();
  const params = useLocalSearchParams<{ checkout?: string }>();
  const [note, setNote] = useState<{ tone: 'success' | 'warn'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const ms = site.membership;
  const cur = me!.member.tier ?? 'free';
  const sub = me!.subscription;
  useEffect(() => {
    if (params.checkout === 'cancelled') setNote({ tone: 'warn', text: 'Checkout was cancelled. Nothing was charged.' });
    if (params.checkout === 'done') {
      setNote({ tone: 'success', text: 'Thanks! Confirming your payment…' });
      billing.waitForTier().then((ok) => setNote(ok ? { tone: 'success', text: 'Your membership is active.' } : { tone: 'success', text: 'Payment received. Your plan will switch shortly.' }));
    }
  }, [params.checkout]); // eslint-disable-line react-hooks/exhaustive-deps
  async function choose(tid: Tier) {
    setBusy(tid); setNote(null);
    try {
      const r = await billing.upgrade(tid);
      if (r === 'cancelled') setNote({ tone: 'warn', text: 'Checkout was cancelled. Nothing was charged.' });
      if (r === 'pending') setNote({ tone: 'success', text: 'Payment received. Your plan will switch in a moment.' });
    } catch (e) {
      setNote({ tone: 'warn', text: e instanceof ApiError ? e.message : 'Checkout did not start. Try again.' });
    } finally { setBusy(null); }
  }
  const canBuy = (tid: Tier) => billing.selfServe || (billing.canPurchase && ms.paywallEnabled && tid !== 'free' && !(sub && (sub.status === 'active' || sub.status === 'past_due')));
  const lines = (tp: TierPerms) => [
    tp.seePublicPhotos ? 'All public photos' : 'Main photo only',
    tp.requestPrivatePhotos ? 'Request private photos' : null,
    tp.seeLikesFrom.length === 3 ? 'See everyone who likes you' : `See likes from ${tp.seeLikesFrom.map((x) => ms.tiers[x].label).join(', ')}`,
    tp.startConversations ? 'Start conversations' : 'Reply to VIP messages',
    tp.priorityLikes ? 'Your likes go to the top' : null,
  ].filter(Boolean) as string[];
  return (
    <Card style={{ gap: 12 }}>
      <H size={18} level={2}>Membership</H>
      {!ms.paywallEnabled ? <Notice tone="success" icon="star">{`${site.name} is free for everyone right now, with full access. Levels below show what changes when the site turns on paid plans.`}</Notice> : null}
      <View style={{ gap: 10 }}>
        {TIERS.map((tid) => {
          const tp = ms.tiers[tid];
          const on = cur === tid;
          return (
            <View key={tid} style={{ borderWidth: on ? 2 : 1, borderColor: on ? '#22655F' : '#E4DED5', borderRadius: 14, padding: 12, gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <Txt bold>{tp.label}{tp.priceLabel ? ` · ${tp.priceLabel}` : tp.label.toLowerCase() === 'free' ? '' : ' · free'}</Txt>
                {on ? <Badge label="Your plan" /> : canBuy(tid) ? (
                  <Btn size="sm" kind="secondary" busy={busy === tid} label={billing.selfServe ? 'Switch (prototype)' : `Choose ${tp.label}`} onPress={() => choose(tid)} />
                ) : null}
              </View>
              <Txt sub size={13}>{lines(tp).join(' · ')}</Txt>
            </View>
          );
        })}
      </View>
      {note ? <Notice tone={note.tone}>{note.text}</Notice> : null}
      {sub && !billing.selfServe ? (
        <View style={{ gap: 6 }}>
          <Txt sub size={13}>{sub.status === 'cancelled'
            ? `Cancelled. ${ms.tiers[sub.tier].label} stays on${sub.currentPeriodEnd ? ' until ' + usDate(sub.currentPeriodEnd) : ' to the end of the period'}.`
            : sub.status === 'past_due' ? 'Your last payment did not go through. Update it with your payment provider.'
            : `${ms.tiers[sub.tier].label} renews${sub.currentPeriodEnd ? ' on ' + usDate(sub.currentPeriodEnd) : ' monthly'}.`}</Txt>
          {sub.status === 'active' || sub.status === 'past_due' ? <Btn size="sm" kind="secondary" label="Cancel membership" style={{ alignSelf: 'flex-start' }} busy={busy === 'cancel'} onPress={async () => { setBusy('cancel'); try { await billing.cancel(); } finally { setBusy(null); } }} /> : null}
        </View>
      ) : null}
      <Txt sub size={12}>{`Same price for every member. Statements show "${site.billingDescriptor}".${billing.selfServe ? ' The prototype takes no payment.' : ''}`}</Txt>
    </Card>
  );
}

/**
 * Help, rules and how to reach the team, from inside the app (Apple 1.2 asks for published contact details;
 * Google Play's child safety rules ask for a way to raise concerns without leaving the app).
 * The Report content form lives on the public website, so it opens in an in-app browser.
 */
function HelpAndSafety() {
  const { site, me } = useSession();
  const pages: [string, string][] = [
    ['community-guidelines', 'Community guidelines'], ['safety-tips', 'Safety tips'], ['child-safety', 'Child safety standards'],
    ['terms', 'Terms of service'], ['privacy', 'Privacy policy'], ['delete-account', 'Deleting your account'],
  ];
  const contactUrl = site.webAddress ? `https://${site.webAddress}/report-content` : null;
  return (
    <Card style={{ gap: 10 }}>
      <H size={18} level={2}>Help, feedback and safety</H>
      <Txt sub size={14}>{`To report a member, use Report on their profile, a photo, a message or a group chat post, and Block to stop them contacting you. Our team reviews every report.`}</Txt>
      <Txt sub size={14}>{`Questions, ideas or something not working? Write to the ${site.name} team and we'll answer here and by email.`}</Txt>
      <Btn size="sm" icon="chat" label={me?.feedbackReplies ? `Feedback · ${me.feedbackReplies} new ${me.feedbackReplies === 1 ? 'reply' : 'replies'}` : 'Send feedback or a question'} style={{ alignSelf: 'flex-start' }}
        onPress={() => router.push('/feedback')} />
      {contactUrl ? (
        <Btn size="sm" kind="secondary" icon="flag" label="Contact the safety team" style={{ alignSelf: 'flex-start' }}
          onPress={() => (Platform.OS === 'web' ? window.open(contactUrl, '_blank') : WebBrowser.openBrowserAsync(contactUrl))} />
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 }}>
        {pages.map(([slug, label]) => (
          <Pressable key={slug} accessibilityRole="link" onPress={() => router.push(`/page/${slug}`)} style={{ minHeight: 36, justifyContent: 'center' }}>
            <Txt size={14} style={{ textDecorationLine: 'underline' }}>{label}</Txt>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

function DeleteAccount() {
  const { api, site, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Card style={{ gap: 10 }}>
      <H size={18} level={2}>Delete account</H>
      <Txt sub size={14}>{`Your profile disappears from ${site.name} right away: nobody can see it, message you or find you, and we stop all emails except sign-in codes you ask for. We keep the account for 6 months in case you change your mind (just sign in again to bring it back), then erase it with your photos and messages for good.`}</Txt>
      {!open ? <Btn size="sm" kind="danger" label="Delete my account" style={{ alignSelf: 'flex-start' }} onPress={() => setOpen(true)} /> : (
        <View style={{ gap: 8 }}>
          <Field label="Type DELETE to confirm" value={confirm} onChangeText={setConfirm} autoCapitalize="characters" />
          <ErrorText error={error} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn size="sm" kind="danger" label="Delete my account" disabled={confirm.trim().toUpperCase() !== 'DELETE'} onPress={async () => {
              setError(null);
              try { await api.deleteAccount(confirm); await signOut().catch(() => {}); router.replace('/'); }
              catch (e) { setError(e instanceof ApiError ? e.message : 'Could not delete. Try again.'); }
            }} />
            <Btn size="sm" kind="secondary" label="Cancel" onPress={() => { setOpen(false); setConfirm(''); }} />
          </View>
        </View>
      )}
    </Card>
  );
}

function SettingsTab() {
  const { api, me, setMe, signOut, site } = useSession();
  const m = me!.member;
  return (
    <View style={{ gap: 16 }}>
      <IdCheckCard />
      {site.hideOptions ? (
        <Card style={{ gap: 8 }}>
          <H size={18} level={2}>Dating and groups</H>
          <Txt sub size={14}>{`Here for friends and not dating, or the other way round? Both switches are off unless you turn them on, and you can switch back any time.`}</Txt>
          <Toggle label="Hide my profile from Dating" hint="You won't show up in Browse or Discover, and you can only message people you've already talked with. Browse and Discover are closed for you while this is on."
            value={!!m.hideFromDating} onChange={async (v) => setMe(await api.updateMe({ hideFromDating: v }))} />
          {site.groups ? (
            <Toggle label="Hide my profile from Groups" hint="Other group members won't see you, and group pages, chat and group events close for you until you turn this off. Your groups' organizers and moderators can still see you're a member."
              value={!!m.hideFromGroups} onChange={async (v) => setMe(await api.updateMe({ hideFromGroups: v }))} />
          ) : null}
        </Card>
      ) : null}
      {/* Website only: the phone apps never show suggestive or nude private photos, so the setting isn't offered there. */}
      {Platform.OS === 'web' ? (
        <Card style={{ gap: 8 }}>
          <H size={18} level={2}>Private photos</H>
          <Toggle label="Blur suggestive and nude private photos" hint={m.hideExplicit
            ? 'On. Private photos that members shared with you and marked suggestive or nude stay blurred until you tap one to view it.'
            : 'Off. Suggestive and nude private photos shared with you show without blurring. Turn this back on any time.'}
            value={m.hideExplicit} onChange={async (v) => setMe(await api.updateMe({ hideExplicit: v }))} />
        </Card>
      ) : null}
      <Card style={{ gap: 8 }}>
        <H size={18} level={2}>Languages</H>
        <LanguagePicker value={memberLanguages(m)} onChange={async (v) => setMe(await api.updateMe({ languages: v }))} />
      </Card>
      <Card style={{ gap: 8 }}>
        <H size={18} level={2}>Units</H>
        <Txt sub size={14}>Heights always show both. This picks which comes first.</Txt>
        <Segmented<Units> value={m.unitsResolved} onChange={async (u) => setMe(await api.updateMe({ units: u }))} options={[
          { value: 'imperial', label: 'Miles, feet and inches' }, { value: 'metric', label: 'Kilometers and cm' },
        ]} />
      </Card>
      <Card style={{ gap: 8 }}>
        <H size={18} level={2}>Phone notifications</H>
        <Txt sub size={14}>For the {site.name} app on iPhone and Android. Notifications never say what the site is about or who it's from.</Txt>
        {NOTIFY_ROWS.map(([k, label]) => (
          <Toggle key={k} label={label} value={{ ...DEFAULT_NOTIFY, ...m.notify }[k]} onChange={async (v) => setMe(await api.updateMe({ notify: { [k]: v } }))} />
        ))}
      </Card>
      <Card style={{ gap: 8 }}>
        <H size={18} level={2}>Email</H>
        <Toggle label={`News and announcements from ${site.name}`} hint="A few emails a year about new features and events. Sign-in codes always arrive when you ask for one."
          value={!m.marketingOptOutAt} onChange={async (v) => setMe(await api.updateMe({ emailNews: v }))} />
      </Card>
      <MembershipCard />
      <Card style={{ gap: 10 }}>
        <H size={18} level={2}>Account</H>
        <Txt sub>Signed in with {m.contact || 'a verified contact'}. This is encrypted and never shown to other members.</Txt>
        <Btn size="sm" kind="secondary" icon="logout" label="Sign out" style={{ alignSelf: 'flex-start' }} onPress={async () => { await signOut(); router.replace('/'); }} />
      </Card>
      <SecurityCard />
      <HelpAndSafety />
      <DeleteAccount />
    </View>
  );
}
