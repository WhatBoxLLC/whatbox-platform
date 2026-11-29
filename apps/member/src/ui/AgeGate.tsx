// Adult sites only: "Adults only" notice before anyone signed out can use the member app. The public
// site sets a cookie on the parent domain when a visitor answers there, so they aren't asked twice.
// Signed-in members already confirmed they are 18+ when they joined.
import { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { useSession } from '../lib/session';
import { storage } from '../lib/storage';
import { Btn, H, Txt, useTheme } from './kit';

const KEY = 'whatbox.adult-ok';
const COOKIE = 'wb_adult_ok';

function cookieSaysOk() {
  return Platform.OS === 'web' && typeof document !== 'undefined' && document.cookie.split('; ').some((c) => c === `${COOKIE}=1`);
}

export function AgeGate() {
  const { site, signedIn } = useSession();
  const t = useTheme();
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    if (site.mode !== 'adult' || signedIn || cookieSaysOk()) { setOk(true); return; }
    storage.get(`${KEY}.${site.slug}`).then((v) => setOk(v === '1')).catch(() => setOk(false));
  }, [site, signedIn]);
  if (ok !== false) return null;
  const accept = () => {
    storage.set(`${KEY}.${site.slug}`, '1').catch(() => {});
    setOk(true);
  };
  return (
    <View role="dialog" aria-modal aria-label="Adults only" style={{ position: Platform.OS === 'web' ? ('fixed' as any) : 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, backgroundColor: 'rgba(20,12,20,0.94)', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <View style={{ backgroundColor: t.surface, borderRadius: 20, padding: 28, maxWidth: 460, width: '100%', gap: 12, alignItems: 'center' }}>
        <View style={{ backgroundColor: t.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 }}><Txt bold color="#FFFFFF">18+</Txt></View>
        <H size={30} level={1}>Adults only</H>
        <Txt sub style={{ textAlign: 'center' }}>
          {site.name} is a community for adults. Members may share adult content. You must be 18 or older, and old enough to view adult content where you live, to continue.
        </Txt>
        <View style={{ gap: 10, alignSelf: 'stretch', marginTop: 8 }}>
          <Btn label="I am 18 or older. Enter" size="lg" onPress={accept} />
          <Btn label="Leave" kind="secondary" onPress={() => Linking.openURL('https://www.google.com')} />
        </View>
      </View>
    </View>
  );
}
