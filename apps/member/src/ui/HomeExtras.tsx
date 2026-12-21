// Member home extras: profile completion, "Your week" numbers and site news. Shown beside Discover on wide screens
// and above/below it on phones. Kept small so Discover stays the main thing.
import type { CompletionItem, MyStats, NewsItem, ProfileCompletion } from '@whatbox/core';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Badge, Btn, Card, H, Icon, relTime, Txt, useTheme, type IconName } from './kit';

export function MyStatsCard({ stats, compact, profile }: { stats: MyStats; compact?: boolean; profile?: ProfileCompletion }) {
  const t = useTheme();
  // Big numbers are the same totals as the Activity tabs they open, so the two pages never disagree.
  // The small line under each says how many of them came in the last week.
  const tiles: { label: string; value: number; week: number; icon: IconName; href: Href; a11y: string }[] = [
    { label: 'Profile views', value: stats.viewsTotal, week: stats.views, icon: 'eye', href: '/activity?tab=views', a11y: `${stats.viewsTotal} profile views, ${stats.views} this week` },
    { label: 'Likes', value: stats.likesTotal, week: stats.likes, icon: 'heart', href: '/activity?tab=likes', a11y: `${stats.likesTotal} likes, ${stats.likes} this week` },
    { label: 'Messages', value: stats.messagesTotal, week: stats.messages, icon: 'chat', href: '/messages', a11y: `${stats.messagesTotal} messages received, ${stats.messages} this week` },
  ];
  return (
    <Card pad={compact ? 12 : 18} style={{ gap: compact ? 8 : 12 }}>
      {!compact ? <H size={18} level={2}>Your activity</H> : null}
      <View style={{ flexDirection: 'row', gap: compact ? 6 : 10 }}>
        {tiles.map((x) => (
          <Pressable key={x.label} accessibilityRole="link" accessibilityLabel={x.a11y} onPress={() => router.push(x.href)}
            style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 2, paddingVertical: compact ? 6 : 10, borderRadius: 12, backgroundColor: pressed ? t.accentSoft : compact ? 'transparent' : t.ground })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Icon name={x.icon} size={compact ? 15 : 17} color={t.accent} />
              <Txt bold size={compact ? 20 : 26}>{x.value}</Txt>
            </View>
            <Txt sub size={12} center>{x.label}</Txt>
            <Txt size={11} center color={x.week ? t.accent : t.sub} bold={!!x.week}>{x.week ? `+${x.week} this week` : 'none this week'}</Txt>
          </Pressable>
        ))}
      </View>
      {!compact && stats.matches ? (
        <Txt sub size={13} center>{`${stats.matches} ${stats.matches === 1 ? 'match' : 'matches'} (you liked each other)`}</Txt>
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
