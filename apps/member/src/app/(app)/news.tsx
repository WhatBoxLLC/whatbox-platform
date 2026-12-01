// All site news aimed at this member, pinned first then newest. The home page shows the first few.
import type { NewsItem } from '@whatbox/core';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSession } from '../../lib/session';
import { NewsList } from '../../ui/HomeExtras';
import { Btn, H, Loading, Notice } from '../../ui/kit';

export default function News() {
  const { api, site } = useSession();
  const [items, setItems] = useState<NewsItem[] | null>(null);
  useEffect(() => { api.news().then(setItems, () => setItems([])); }, [api]);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={{ maxWidth: 640, width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 24, gap: 14 }}>
        <Btn size="sm" kind="secondary" icon="back" label="Back" style={{ alignSelf: 'flex-start' }} onPress={() => (router.canGoBack() ? router.back() : router.replace('/discover'))} />
        <H size={30}>{site.name} news</H>
        {!items ? <Loading /> : items.length ? <NewsList items={items} title="All news" showAll /> : <Notice tone="info" icon="file">No news right now.</Notice>}
      </View>
    </ScrollView>
  );
}
