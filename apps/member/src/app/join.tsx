import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { IS_PREVIEW } from '../lib/backend';
import { trackJoinPage } from '../lib/meta-pixel';
import { trackRedditJoinPage } from '../lib/reddit-pixel';
import { noteJoinVisit } from '../lib/signup-source';
import { useSession } from '../lib/session';
import { AuthFrame } from '../ui/AuthFrame';
import { JoinForm } from '../ui/JoinForm';
import { Notice } from '../ui/kit';

export default function Join() {
  const params = useLocalSearchParams<{ mode?: string; fb?: string; rd?: string }>();
  const { mode, fb, rd } = params;
  const signIn = mode === 'signin';
  const { api, site } = useSession();
  useEffect(() => { noteJoinVisit(params); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- Sign in too: a new email there also makes an account
  useEffect(() => { if (!signIn && site) trackJoinPage(site, api.siteKey, fb); }, [api.siteKey, fb, signIn, site]);
  useEffect(() => { if (!signIn && site) trackRedditJoinPage(site, api.siteKey, rd); }, [api.siteKey, rd, signIn, site]);
  return (
    <AuthFrame>
      <View style={{ gap: 24 }}>
        <JoinForm key={signIn ? 'signin' : 'join'} title={signIn ? 'Sign in' : Platform.OS === 'web' ? 'Join free' : 'Create account'} signIn={signIn} />
        {IS_PREVIEW ? <Notice tone="warn" title="Prototype tip">Use alex@example.com to sign in as the demo member, or any new email to try signup from scratch.</Notice> : null}
      </View>
    </AuthFrame>
  );
}
