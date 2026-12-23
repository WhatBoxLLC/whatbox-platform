import { router, Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ON_ADMIN_HOST } from '../lib/backend';
import { SessionProvider, useSession } from '../lib/session';
import { PrototypeBar } from '../ui/PrototypeBar';
import { UpdateBanner } from '../ui/UpdateBanner';
import { AgeGate } from '../ui/AgeGate';
import { useAppInsets } from '../ui/kit';

function WebHead() {
  const { site } = useSession();
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.title = ON_ADMIN_HOST ? 'WhatBox Admin' : site.name;
    const id = 'site-fonts';
    let link = document.getElementById(id) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
    if (site.theme.fontsHref) link.href = site.theme.fontsHref;
    document.body.style.backgroundColor = site.theme.ground;
    let robots = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!robots) { robots = document.createElement('meta'); robots.name = 'robots'; document.head.appendChild(robots); }
    robots.content = 'noindex'; // the member app is never indexed; SEO pages come from apps/web
  }, [site]);
  return null;
}

function Shell() {
  const { site } = useSession();
  // The WhatBox admin address only shows the admin, never member pages.
  const path = usePathname();
  // The apps draw behind the clock and camera cutout, so every screen keeps clear of them. They are at the
  // top on most phones and down one side on iPhone Duo. On the web this is all 0.
  const { top, left, right } = useAppInsets();
  useEffect(() => { if (ON_ADMIN_HOST && !path.startsWith('/admin')) router.replace('/admin'); }, [path]);
  return (
    <View style={{ flex: 1, backgroundColor: site.theme.ground, paddingTop: top }}>
      <WebHead />
      <PrototypeBar />
      <UpdateBanner />
      <Stack screenOptions={({ route }) => ({
        headerShown: false,
        // Signed in, the join screen can still be underneath. iPhones go back on a swipe anywhere on the page, which
        // would fight swiping right to like someone.
        gestureEnabled: route.name !== '(app)',
        // (app)/_layout.tsx handles its own sides, so its menu bars still reach the edge of the screen.
        contentStyle: { backgroundColor: site.theme.ground, ...(route.name === '(app)' ? null : { paddingLeft: left, paddingRight: right }) },
      })} />
      <AgeGate />
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SessionProvider fallback={<View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F6F3EE' }}><ActivityIndicator color="#22655F" size="large" /></View>}>
        <Shell />
      </SessionProvider>
    </SafeAreaProvider>
  );
}
