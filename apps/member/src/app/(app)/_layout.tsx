// Signed-in chrome: top nav on wide screens (like the mockup's web header), bottom tabs on phones.
// Groups is its own menu item (it used to be a tab inside Events, and members missed it). It shows only
// on sites with groups on, and not for a member whose "Hide from Groups" switch is on.
import { Link, Redirect, Slot, usePathname, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { setReturnTo } from '../../lib/after-sign-in';
import { useSession } from '../../lib/session';
import { useHiddenFromGroups } from '../../ui/HiddenNotice';
import { Avatar, fonts, Icon, Logo, useAppInsets, useTheme, useWide, type IconName } from '../../ui/kit';

const TABS: { href: Href; match: string; label: string; icon: IconName }[] = [
  { href: '/discover', match: '/discover', label: 'Discover', icon: 'star' },
  { href: '/browse', match: '/browse', label: 'Browse', icon: 'search' },
  { href: '/activity', match: '/activity', label: 'Activity', icon: 'heart' },
  { href: '/groups', match: '/groups', label: 'Groups', icon: 'users' },
  { href: '/events', match: '/events', label: 'Events', icon: 'calendar' },
  { href: '/messages', match: '/messages', label: 'Messages', icon: 'chat' },
  { href: '/me', match: '/me', label: 'Me', icon: 'user' },
];

/** Is this tab the page we're on? Whole path parts only, so "/me" doesn't also light up on "/messages". */
const isOn = (path: string, match: string) => path === match || path.startsWith(`${match}/`);

export default function AppLayout() {
  const { signedIn, me, unread, refreshUnread, site } = useSession();
  const t = useTheme();
  const wide = useWide(760);
  const roomy = useWide(960); // below this (an open iPhone Duo, small tablets) the top menu is packed tighter so nothing overlaps
  const path = usePathname();
  const insets = useAppInsets();
  const hiddenFromGroups = useHiddenFromGroups();
  useEffect(() => { refreshUnread(); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!signedIn || !me) { setReturnTo(path); return <Redirect href="/join" />; }
  if (!me.member.profileComplete) return <Redirect href="/onboarding" />;
  // A required question added after they joined: ask it before anything else.
  if (me.completion?.missingRequired.some((i) => !i.partner)) return <Redirect href="/finish-profile" />;
  const main = me.photos.find((p) => p.kind === 'main');
  const tabs = TABS.filter((x) => x.label !== 'Groups' || (site.groups && !hiddenFromGroups));
  // Seven items on a phone: a touch smaller so "Messages" and "Discover" still fit on narrow screens.
  const phoneLabel = tabs.length > 6 ? 11 : 12;

  const tabLabel = (label: string, on: boolean, size: number) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Text style={{ fontFamily: fonts(t).body, fontWeight: on ? '700' : '600', fontSize: size, color: on ? t.accent : wide ? '#2E3A37' : '#5B6663' }}>{label}</Text>
    </View>
  );
  const unreadBadge = unread > 0 ? (
    <View style={{ backgroundColor: t.alert, borderRadius: 999, paddingHorizontal: 7, minWidth: 18, alignItems: 'center' }}>
      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>{unread}</Text>
    </View>
  ) : null;

  return (
    <View style={{ flex: 1 }}>
      {wide ? (
        <View style={{ backgroundColor: t.surface, borderBottomWidth: 1, borderColor: t.line, paddingLeft: insets.left, paddingRight: insets.right }}>
          <View style={{ maxWidth: 1200, width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: roomy ? 24 : 12 }}>
            <Logo />
            <View role="navigation" style={{ flexDirection: 'row', gap: 4, flex: 1 }}>
              {tabs.filter((x) => x.label !== 'Me').map((tab) => {
                const on = isOn(path, tab.match);
                return (
                  <Link key={tab.label} href={tab.href} asChild>
                    <Pressable aria-current={on ? 'page' : undefined} style={{ paddingHorizontal: roomy ? 14 : 10, paddingVertical: 10, borderRadius: 999, backgroundColor: on ? t.accentSoft : 'transparent', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {tabLabel(tab.label, on, 15)}
                      {tab.label === 'Messages' ? unreadBadge : null}
                    </Pressable>
                  </Link>
                );
              })}
            </View>
            <Link href="/feedback" asChild>
              <Pressable aria-current={path.startsWith('/feedback') ? 'page' : undefined} accessibilityLabel={`Send feedback or a question to the ${site.name} team`} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: path.startsWith('/feedback') ? t.accentSoft : 'transparent', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name="chat" size={18} color={path.startsWith('/feedback') ? t.accent : '#2E3A37'} />
                {roomy ? tabLabel('Feedback', path.startsWith('/feedback'), 14) : null}
              </Pressable>
            </Link>
            <Link href="/me" asChild>
              <Pressable accessibilityLabel={me.feedbackReplies ? 'My profile, new reply from the team' : 'My profile'}>
                <Avatar photo={main} size={44} />
                {me.feedbackReplies ? <View style={{ position: 'absolute', top: 0, right: 0, width: 12, height: 12, borderRadius: 6, backgroundColor: t.alert, borderWidth: 2, borderColor: t.surface }} /> : null}
              </Pressable>
            </Link>
          </View>
        </View>
      ) : null}
      <View style={{ flex: 1, paddingLeft: insets.left, paddingRight: insets.right, paddingBottom: wide ? insets.bottom : 0 }}>
        <Slot />
      </View>
      {!wide ? (
        <View role="navigation" style={{ flexDirection: 'row', backgroundColor: t.surface, borderTopWidth: 1, borderColor: t.line, paddingBottom: Math.max(insets.bottom, 10), paddingTop: 8, paddingLeft: insets.left, paddingRight: insets.right }}>
          {tabs.map((tab) => {
            const on = isOn(path, tab.match);
            return (
              <Link key={tab.label} href={tab.href} asChild>
                <Pressable aria-current={on ? 'page' : undefined} style={{ flex: 1, alignItems: 'center', gap: 3, minHeight: 48, justifyContent: 'center' }}>
                  <View>
                    <Icon name={tab.icon} size={24} color={on ? t.accent : '#5B6663'} />
                    {tab.label === 'Messages' && unread > 0 ? <View style={{ position: 'absolute', top: -4, right: -10 }}>{unreadBadge}</View> : null}
                    {tab.label === 'Me' && me.feedbackReplies ? <View style={{ position: 'absolute', top: -2, right: -4, width: 10, height: 10, borderRadius: 5, backgroundColor: t.alert }} accessibilityLabel="New reply from the team" /> : null}
                  </View>
                  {tabLabel(tab.label, on, phoneLabel)}
                </Pressable>
              </Link>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
