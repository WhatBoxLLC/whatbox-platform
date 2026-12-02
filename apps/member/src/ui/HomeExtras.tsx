// Member home extras: profile completion, "Your week" numbers and site news. Shown beside Discover on wide screens
// and above/below it on phones. Kept small so Discover stays the main thing.
import type { CompletionItem, MyStats, NewsItem, ProfileCompletion, SitePulse } from '@whatbox/core';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Badge, Btn, Card, H, Icon, relTime, Txt, useTheme, type IconName } from './kit';

const pulseTitle = (p: SitePulse, site: string) =>
  p.window === 'lastVisit' ? 'Since your last visit' : p.window === 'day' ? `Today on ${site}` : p.window === 'week' ? `This week on ${site}` : `This month on ${site}`;
const pulseHint = (p: SitePulse) => p.window === 'day' ? 'last 24 hours' : p.window === 'week' ? 'last 7 days' : p.window === 'month' ? 'last 30 days' : '';
const n = (x: number) => x.toLocaleString('en-US');

/**
 * Site-wide activity: real totals since the member's last visit, so the site shows it is alive even when nobody new
 * is their match. No names or faces. Numbers that are zero are left out, and the card hides when all are.
 */
export function SitePulseCard({ pulse, site, compact }: { pulse: SitePulse; site: string; compact?: boolean }) {
  const t = useTheme();
  const items: { value: number; label: string; icon: IconName }[] = [
    { value: pulse.activeMembers, label: pulse.activeMembers === 1 ? 'member active' : 'members active', icon: 'users' },
    { value: pulse.newMembers, label: pulse.newMembers === 1 ? 'new member' : 'new members', icon: 'plus' },
    { value: pulse.messages, label: pulse.messages === 1 ? 'message sent' : 'messages sent', icon: 'chat' },
    { value: pulse.likes, label: pulse.likes === 1 ? 'like' : 'likes', icon: 'heart' },
  ].filter((x) => x.value > 0) as { value: number; label: string; icon: IconName }[];
  if (!items.length && !pulse.onlineNow) return null;
  const online = pulse.onlineNow ? (
    <Pressable accessibilityRole="link" accessibilityLabel={`${pulse.onlineNow} online now. Browse who's online.`} onPress={() => router.push('/browse?online=1')}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: '#2F7A52' }} />
      <Txt bold size={compact ? 13 : 14} color="#23663F">{`${n(pulse.onlineNow)} online now`}</Txt>
      <Icon name="next" size={13} color="#23663F" />
    </Pressable>
  ) : null;
  if (compact) {
    return (
      <View accessibilityRole="summary" style={{ backgroundColor: t.accentSoft, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <Txt bold size={14} color={t.accent}>{pulseTitle(pulse, site)}</Txt>
          {online}
        </View>
        {items.length ? <Txt size={13}>{items.map((x) => `${n(x.value)} ${x.label}`).join(' · ')}</Txt> : null}
      </View>
    );
  }
  return (
    <Card pad={18} style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
        <H size={18} level={2}>{pulseTitle(pulse, site)}</H>
        {pulseHint(pulse) ? <Txt sub size={13}>{pulseHint(pulse)}</Txt> : null}
      </View>
      {items.length ? (
        <View style={{ flexDirection: 'row', flexWrap: items.length === 4 ? 'wrap' : 'nowrap', gap: 10 }}>
          {items.map((x) => (
            <View key={x.label} style={{ flexBasis: items.length === 4 ? '46%' : 0, flexGrow: 1, backgroundColor: t.ground, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name={x.icon} size={16} color={t.accent} />
                <Txt bold size={22}>{n(x.value)}</Txt>
              </View>
              <Txt sub size={12}>{x.label}</Txt>
            </View>
          ))}
        </View>
      ) : null}
      {online}
    </Card>
  );
}

export function MyStatsCard({ stats, compact, profile }: { stats: MyStats; compact?: boolean; profile?: ProfileCompletion }) {
  const t = useTheme();
  const tiles: { label: string; value: number; icon: IconName; href: Href; a11y: string }[] = [
    { label: 'Profile views', value: stats.views, icon: 'eye', href: '/activity?tab=views', a11y: `${stats.views} profile views this week` },
    { label: 'Likes', value: stats.likes, icon: 'heart', href: '/activity?tab=likes', a11y: `${stats.likes} likes this week` },
    { label: 'Messages', value: stats.messages, icon: 'chat', href: '/messages', a11y: `${stats.messages} messages this week` },
  ];
  return (
    <Card pad={compact ? 12 : 18} style={{ gap: compact ? 8 : 12 }}>
      {!compact ? (
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <H size={18} level={2}>Your week</H>
          <Txt sub size={13}>last {stats.days} days</Txt>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: compact ? 6 : 10 }}>
        {tiles.map((x) => (
          <Pressable key={x.label} accessibilityRole="link" accessibilityLabel={x.a11y} onPress={() => router.push(x.href)}
            style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 2, paddingVertical: compact ? 6 : 10, borderRadius: 12, backgroundColor: pressed ? t.accentSoft : compact ? 'transparent' : t.ground })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Icon name={x.icon} size={compact ? 15 : 17} color={t.accent} />
              <Txt bold size={compact ? 20 : 26}>{x.value}</Txt>
            </View>
            <Txt sub size={12} center>{x.label}</Txt>
          </Pressable>
        ))}
      </View>
      {!compact ? (
        <Txt sub size={13} center>
          {[`${stats.viewsTotal} views`, `${stats.likesTotal} likes`, `${stats.matches} ${stats.matches === 1 ? 'match' : 'matches'}`].join(' · ')} in all
        </Txt>
      ) : null}
      {compact && profile && profile.percent < 100 ? (
        <Pressable accessibilityRole="link" accessibilityLabel={`Your profile is ${profile.percent}% complete. Finish your profile.`} onPress={() => router.push('/me')}
          style={{ borderTopWidth: 1, borderColor: t.line, paddingTop: 8, gap: 5 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Txt bold size={13}>{`Profile ${profile.percent}%`}</Txt>
            <Txt sub size={13} numberOfLines={1} style={{ flex: 1 }}>{`Next: ${nextStep(profile.missing[0])}`}</Txt>
            <Icon name="next" size={14} color={t.accent} />
          </View>
          <View style={{ height: 5, borderRadius: 3, backgroundColor: t.ground, overflow: 'hidden' }}>
            <View style={{ width: `${profile.percent}%`, height: '100%', backgroundColor: t.accent }} />
          </View>
        </Pressable>
      ) : null}
      {stats.upgrade ? (
        <Pressable accessibilityRole="link" onPress={() => router.push(stats.upgrade!.what.includes('viewed') ? '/activity?tab=views' : '/activity?tab=likes')}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Icon name="star" size={14} color={t.alert} />
          <Txt size={13} color={t.alert} bold>{`${cap(stats.upgrade.what)} with ${stats.upgrade.label}`}</Txt>
          <Icon name="next" size={14} color={t.alert} />
        </Pressable>
      ) : null}
    </Card>
  );
}

/** Shown only while something is missing. Tapping it opens the profile editor. */
export function ProfileCard({ p, compact }: { p: ProfileCompletion; compact?: boolean }) {
  const t = useTheme();
  if (p.percent >= 100) return null;
  const next = p.missing.slice(0, compact ? 1 : 3);
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`Your profile is ${p.percent}% complete. Finish your profile.`} onPress={() => router.push('/me')}>
      <Card pad={compact ? 12 : 18} style={{ gap: compact ? 6 : 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          {compact ? <Txt bold size={14}>{`Profile ${p.percent}% complete`}</Txt> : <H size={18} level={2}>Your profile</H>}
          {compact ? <Icon name="next" size={16} color={t.accent} /> : <Txt bold size={18} color={t.accent}>{`${p.percent}%`}</Txt>}
        </View>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: t.ground, overflow: 'hidden' }}>
          <View style={{ width: `${p.percent}%`, height: '100%', backgroundColor: t.accent, borderRadius: 4 }} />
        </View>
        {compact ? <Txt sub size={13} numberOfLines={1}>{`Next: ${nextStep(next[0])}`}</Txt> : (
          <View style={{ gap: 4 }}>
            <Txt sub size={13}>Complete profiles get more views and replies. Next:</Txt>
            {next.map((s) => (
              <View key={s.key + (s.partner ? '_p' : '')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name="plus" size={14} color={t.accent} />
                <Txt size={14} numberOfLines={1} style={{ flexShrink: 1 }}>{nextStep(s)}</Txt>
              </View>
            ))}
            <Txt bold size={14} color={t.accent}>Finish my profile</Txt>
          </View>
        )}
      </Card>
    </Pressable>
  );
}

const nextStep = (i: CompletionItem) =>
  i.key === 'mainPhoto' ? 'Add a main photo' : i.key === 'about' ? 'Write about yourself' : i.key === 'displayName' ? 'Add a display name'
    : `Answer "${i.label}"${i.partner ? ' for your partner' : ''}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function NewsList({ items, more, title = 'Site news', showAll }: { items: NewsItem[]; more?: number; title?: string; showAll?: boolean }) {
  const t = useTheme();
  if (!items.length) return null;
  return (
    <Card pad={0} style={{ overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 4 }}>
        <Icon name="file" size={18} color={t.accent} />
        <H size={18} level={2}>{title}</H>
      </View>
      {items.map((n, i) => <NewsRow key={n.id} n={n} first={i === 0} startOpen={showAll && i === 0} />)}
      {more ? (
        <Pressable accessibilityRole="link" onPress={() => router.push('/news')} style={{ borderTopWidth: 1, borderColor: t.line, padding: 14, alignItems: 'center' }}>
          <Txt bold size={14} color={t.accent}>{`See all news (${more} more)`}</Txt>
        </Pressable>
      ) : null}
    </Card>
  );
}

function NewsRow({ n, first, startOpen }: { n: NewsItem; first: boolean; startOpen?: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(!!startOpen);
  const paras = n.body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const long = n.body.length > 90 || paras.length > 1;
  return (
    <View style={{ paddingHorizontal: 18, paddingVertical: 12, gap: 4, borderTopWidth: first ? 0 : 1, borderColor: t.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        {n.pinned ? <Icon name="pin" size={14} color={t.accent} /> : null}
        <Txt bold size={15} style={{ flexShrink: 1 }}>{n.title}</Txt>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Txt sub size={12}>{relTime(n.at)}</Txt>
        {n.isNew ? <Badge label="New" tone="accent" /> : null}
      </View>
      {paras.length ? (open ? paras.map((p, i) => <Txt key={i} size={14}>{p}</Txt>) : <Txt size={14} numberOfLines={2}>{paras.join(' ')}</Txt>) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginTop: 2 }}>
        {long ? (
          <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityLabel={open ? `Show less of ${n.title}` : `Read more of ${n.title}`}>
            <Txt size={13} bold color={t.accent}>{open ? 'Show less' : 'Read more'}</Txt>
          </Pressable>
        ) : null}
        {n.link ? <Btn size="sm" kind="secondary" label={n.linkLabel || 'Learn more'} onPress={() => Linking.openURL(n.link!)} /> : null}
      </View>
    </View>
  );
}
