// First screen of the iPhone and Android apps when signed out: create an account or sign in, nothing else.
// People already read about the site in the app store. The long landing page (app/index.tsx) is for the web only.
import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '../lib/session';
import { Btn, H, Icon, Logo, Txt, useTheme } from './kit';

const LINKS = [['terms', 'Terms'], ['privacy', 'Privacy'], ['faq', 'Help']] as const;

export function AppWelcome() {
  const { site } = useSession();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: Math.max(insets.bottom, 16) }}>
      <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 28, paddingVertical: 32 }}>
        <Logo size={52} />
        {/* No audience line: on a health site, someone may see the phone over a member's shoulder. */}
        <H size={32} style={{ textAlign: 'center', maxWidth: 340 }}>{site.tagline}</H>
      </View>
      <View style={{ width: '100%', maxWidth: 420, alignSelf: 'center', gap: 12 }}>
        <Btn label="Create account" size="lg" onPress={() => router.push('/join')} />
        <Btn label="Sign in" size="lg" kind="secondary" onPress={() => router.push('/join?mode=signin')} />
        <Txt sub size={14} center>
          {`Already a member${site.webAddress ? ` on ${site.webAddress}` : ' on the website'}? Sign in with the same email. It's the same account.`}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 8 }}>
          <Icon name="lock" size={15} color={t.sub} />
          <Txt sub size={13}>{site.mode === 'sensitive' ? 'Adults 18+. Profiles are only visible to members.' : 'Adults 18+. Your email is never shown to other members.'}</Txt>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
          {LINKS.map(([slug, label]) => (
            <Pressable key={slug} accessibilityRole="link" onPress={() => router.push(`/page/${slug}`)} style={{ minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center' }}>
              <Txt sub size={13} style={{ textDecorationLine: 'underline' }}>{label}</Txt>
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
