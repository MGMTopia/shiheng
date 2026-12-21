import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Card, Chip, PrimaryButton, Screen, SecondaryButton, SectionTitle } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import {
  appleMapsDirectionsUrl, appleMapsSearchUrl, googleMapsDirectionsUrl, googleMapsSearchUrl,
  nearbyMapLinks, nearbyQuery, uberEatsSearchUrl,
} from '@/domain/external-links';
import { useI18n } from '@/i18n/use-i18n';

const PLACE_KEY = 'shiheng.nearbyPlace';

export default function NearbyScreen() {
  const { language } = useI18n();
  const copy = language === 'en' ? {
    title: 'Nearby food and shops',
    subtitle: 'Type a suburb, then open Google Maps or Apple Maps. The app does not keep a map of its own, and it does not read your location.',
    placePlaceholder: 'Suburb, street or postcode, e.g. Chatswood',
    searching: 'Searching around {place}.',
    lookFor: 'What to look for',
    google: 'Open in Google Maps',
    apple: 'Open in Apple Maps',
    osm: 'Open in OpenStreetMap',
    directions: 'Directions',
    destPlaceholder: 'Shop or restaurant name, optional',
    destination: 'Destination: {dest}',
    googleDir: 'Google Maps directions',
    appleDir: 'Apple Maps directions',
    takeaway: 'Takeaway',
    takeawayHint: 'Opens Uber Eats search. The site will ask for a delivery address.',
    uber: 'Search Uber Eats',
    googleTakeaway: 'Search takeaway on Google Maps',
    appleTakeaway: 'Search takeaway on Apple Maps',
    logMeal: 'Ate out? Log this meal',
    chineseFood: 'Chinese food',
  } : {
    title: '附近吃什么、去哪买',
    subtitle: '输入郊区后，交给谷歌地图或 Apple 地图打开。应用自己不做地图，也不读取手机定位。吃完再回来记一餐。',
    placePlaceholder: '郊区、街道或邮编，例如 Chatswood',
    searching: '会按「{place}」附近来搜。',
    lookFor: '想找什么',
    google: '用谷歌地图打开',
    apple: '用 Apple 地图打开',
    osm: '用 OpenStreetMap 打开',
    directions: '导航过去',
    destPlaceholder: '店名或地址，可不填',
    destination: '目的地：{dest}',
    googleDir: '谷歌地图导航',
    appleDir: 'Apple 地图导航',
    takeaway: '点外卖',
    takeawayHint: '打开 Uber Eats 搜索页，由对方网站询问送餐地址。',
    uber: '在 Uber Eats 搜索',
    googleTakeaway: '在谷歌地图搜外卖',
    appleTakeaway: '在 Apple 地图搜外卖',
    logMeal: '吃完了，去记一餐',
    chineseFood: '中餐',
  };
  const fill = (template: string, params: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
  const [place, setPlace] = useState('');
  const [destination, setDestination] = useState('');
  const [topicId, setTopicId] = useState<(ReturnType<typeof nearbyMapLinks>[number]['id'])>('restaurants');

  useEffect(() => {
    void AsyncStorage.getItem(PLACE_KEY).then((saved) => {
      setPlace(saved?.trim() || 'Sydney');
    });
  }, []);

  const topics = nearbyMapLinks(place);
  const topic = topics.find((item) => item.id === topicId) ?? topics[0];
  const takeawayQuery = nearbyQuery(copy.chineseFood, place);
  const dest = destination.trim() || topic.query;

  const rememberPlace = (value: string) => {
    setPlace(value);
    void AsyncStorage.setItem(PLACE_KEY, value.trim());
  };

  const open = (url: string) => { void Linking.openURL(url); };

  return <Screen>
    <View>
      <Text style={styles.title}>{copy.title}</Text>
      <Text style={styles.subtitle}>{copy.subtitle}</Text>
    </View>

    <Card style={styles.gap}>
      <TextInput
        value={place}
        onChangeText={rememberPlace}
        placeholder={copy.placePlaceholder}
        placeholderTextColor={colors.inkMuted}
        style={styles.input}
        autoCapitalize="none"
      />
      <Text style={styles.hint}>{fill(copy.searching, { place: place.trim() || 'Australia' })}</Text>
    </Card>

    <SectionTitle>{copy.lookFor}</SectionTitle>
    <View style={styles.chips}>{topics.map((item) => (
      <Chip key={item.id} label={language === 'en' ? item.en : item.zh} active={topicId === item.id} onPress={() => setTopicId(item.id)} />
    ))}</View>

    <Card style={styles.gap}>
      <Text style={styles.current}>{topic.query}</Text>
      <PrimaryButton label={copy.google} onPress={() => open(topic.google)} />
      <SecondaryButton label={copy.apple} onPress={() => open(topic.apple)} />
      <SecondaryButton label={copy.osm} onPress={() => open(topic.osm)} />
    </Card>

    <SectionTitle>{copy.directions}</SectionTitle>
    <Card style={styles.gap}>
      <TextInput
        value={destination}
        onChangeText={setDestination}
        placeholder={copy.destPlaceholder}
        placeholderTextColor={colors.inkMuted}
        style={styles.input}
        autoCapitalize="none"
      />
      <Text style={styles.hint}>{fill(copy.destination, { dest })}</Text>
      <PrimaryButton label={copy.googleDir} onPress={() => open(googleMapsDirectionsUrl(dest))} />
      <SecondaryButton label={copy.appleDir} onPress={() => open(appleMapsDirectionsUrl(dest))} />
    </Card>

    <SectionTitle>{copy.takeaway}</SectionTitle>
    <Card style={styles.gap}>
      <Text style={styles.takeawayHint}>{copy.takeawayHint}</Text>
      <SecondaryButton label={copy.uber} onPress={() => open(uberEatsSearchUrl(takeawayQuery))} />
      <SecondaryButton label={copy.googleTakeaway} onPress={() => open(googleMapsSearchUrl(nearbyQuery('takeaway', place)))} />
      <SecondaryButton label={copy.appleTakeaway} onPress={() => open(appleMapsSearchUrl(nearbyQuery('takeaway', place)))} />
    </Card>

    <SecondaryButton label={copy.logMeal} onPress={() => router.push('/quick-log')} />
  </Screen>;
}

const styles = StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800' },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  gap: { gap: spacing.md },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, paddingHorizontal: spacing.md, color: colors.ink, backgroundColor: colors.surfaceMuted },
  hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  takeawayHint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  current: { color: colors.ink, fontSize: 16, fontWeight: '800' },
});
