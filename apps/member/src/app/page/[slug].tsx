import { parseBody, parseInline, plainText, type ContentPage } from '@whatbox/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import * as WebBrowser from 'expo-web-browser';
import { Platform, ScrollView, Text, View } from 'react-native';
import { useSession } from '../../lib/session';
import { Btn, Eyebrow, H, Loading, Logo, Page, Txt, useTheme } from '../../ui/kit';

export default function ContentPageScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { api } = useSession();
  const [page, setPage] = useState<ContentPage | null | undefined>(undefined);
  useEffect(() => { api.page(slug).then(setPage).catch(() => setPage(null)); }, [api, slug]);
  return (
    <ScrollView>
      <Page max={760} style={{ gap: 18 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Logo />
          <Btn label="Back" kind="secondary" size="sm" icon="back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
        {page === undefined ? <Loading /> : page === null ? <Txt>Page not found.</Txt> : (
          <View style={{ gap: 14, marginTop: 12 }}>
            {page.category ? <Eyebrow>{page.category}</Eyebrow> : null}
            <H size={38}>{page.title}</H>
            <Body body={page.body} />
          </View>
        )}
      </Page>
    </ScrollView>
  );
}

// The same body format as the public website (parseBody): headings, lists, question/answer blocks, **bold** and links.
// Links to another public page stay in the app; the rest (Report content, sign-in, outside sites) open in a browser.
function open(href: string, webAddress?: string) {
  const page = /^\/([a-z0-9-]+)$/.exec(href);
  if (page && page[1] !== 'report-content') { router.push(`/page/${page[1]}`); return; }
  const url = href.startsWith('/') ? (webAddress ? `https://${webAddress}${href}` : null) : href;
  if (!url) return;
  if (Platform.OS === 'web') window.open(url, '_blank');
  else WebBrowser.openBrowserAsync(url);
}

function Inline({ text, bold }: { text: string; bold?: boolean }) {
  const t = useTheme();
  const { site } = useSession();
  return (
    <Txt size={17} bold={bold}>
      {parseInline(text).map((r, i) => r.type === 'bold' ? <Text key={i} style={{ fontWeight: '700' }}>{r.text}</Text>
        : r.type === 'link' ? <Text key={i} accessibilityRole="link" style={{ color: t.accent, textDecorationLine: 'underline' }} onPress={() => open(r.href, site.webAddress)}>{r.text}</Text>
        : r.text)}
    </Txt>
  );
}

function Body({ body }: { body: string }) {
  return (
    <View style={{ gap: 14 }}>
      {parseBody(body).map((b, i) => {
        if (b.type === 'heading') return <H key={i} size={b.level === 2 ? 24 : 20} level={b.level} style={{ marginTop: 8 }}>{plainText(b.text)}</H>;
        if (b.type === 'list') return (
          <View key={i} style={{ gap: 6 }}>
            {b.items.map((it, j) => (
              <View key={j} style={{ flexDirection: 'row', gap: 8 }}>
                <Txt size={17}>{b.ordered ? `${j + 1}.` : '•'}</Txt>
                <View style={{ flex: 1 }}><Inline text={it} /></View>
              </View>
            ))}
          </View>
        );
        if (b.type === 'titled') return <View key={i} style={{ gap: 4 }}><Inline text={b.title} bold /><Inline text={b.text} /></View>;
        return <Inline key={i} text={b.text} />;
      })}
    </View>
  );
}
