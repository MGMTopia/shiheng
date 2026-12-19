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
import { useProfile } from '@/store/nutrition-store';

const PLACE_KEY = 'shiheng.nearbyPlace';

export default function NearbyScreen() {
  const lang = useProfile().profile.language;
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
  const takeawayQuery = nearbyQuery(lang === 'en' ? 'Chinese food' : '中餐', place);
  const dest = destination.trim() || topic.query;

  const rememberPlace = (value: string) => {
    setPlace(value);
    void AsyncStorage.setItem(PLACE_KEY, value.trim());
  };

  const open = (url: string) => { void Linking.openURL(url); };

  return <Screen>
    <View>
      <Text style={styles.title}>{lang === 'en' ? 'Nearby food and shops' : '附近吃什么、去哪买'}</Text>
      <Text style={styles.subtitle}>{lang === 'en'
        ? 'Type a suburb, then open Google Maps or Apple Maps. The app does not keep a map of its own, and it does not read your location.'
        : '输入郊区后，交给谷歌地图或 Apple 地图打开。应用自己不做地图，也不读取手机定位。吃完再回来记一餐。'}</Text>
    </View>

    <Card style={styles.gap}>
      <TextInput
        value={place}
        onChangeText={rememberPlace}
        placeholder={lang === 'en' ? 'Suburb, street or postcode, e.g. Chatswood' : '郊区、街道或邮编，例如 Chatswood'}
        placeholderTextColor={colors.inkMuted}
        style={styles.input}
        autoCapitalize="none"
      />
      <Text style={styles.hint}>{lang === 'en' ? `Searching around ${place.trim() || 'Australia'}.` : `会按「${place.trim() || 'Australia'}」附近来搜。`}</Text>
    </Card>

    <SectionTitle>{lang === 'en' ? 'What to look for' : '想找什么'}</SectionTitle>
    <View style={styles.chips}>{topics.map((item) => (
      <Chip key={item.id} label={lang === 'en' ? item.en : item.zh} active={topicId === item.id} onPress={() => setTopicId(item.id)} />
    ))}</View>

    <Card style={styles.gap}>
      <Text style={styles.current}>{topic.query}</Text>
      <PrimaryButton label={lang === 'en' ? 'Open in Google Maps' : '用谷歌地图打开'} onPress={() => open(topic.google)} />
      <SecondaryButton label={lang === 'en' ? 'Open in Apple Maps' : '用 Apple 地图打开'} onPress={() => open(topic.apple)} />
      <SecondaryButton label={lang === 'en' ? 'Open in OpenStreetMap' : '用 OpenStreetMap 打开'} onPress={() => open(topic.osm)} />
    </Card>

    <SectionTitle>{lang === 'en' ? 'Directions' : '导航过去'}</SectionTitle>
    <Card style={styles.gap}>
      <TextInput
        value={destination}
        onChangeText={setDestination}
        placeholder={lang === 'en' ? 'Shop or restaurant name, optional' : '店名或地址，可不填'}
        placeholderTextColor={colors.inkMuted}
        style={styles.input}
        autoCapitalize="none"
      />
      <Text style={styles.hint}>{lang === 'en' ? `Destination: ${dest}` : `目的地：${dest}`}</Text>
      <PrimaryButton label={lang === 'en' ? 'Google Maps directions' : '谷歌地图导航'} onPress={() => open(googleMapsDirectionsUrl(dest))} />
      <SecondaryButton label={lang === 'en' ? 'Apple Maps directions' : 'Apple 地图导航'} onPress={() => open(appleMapsDirectionsUrl(dest))} />
    </Card>

    <SectionTitle>{lang === 'en' ? 'Takeaway' : '点外卖'}</SectionTitle>
    <Card style={styles.gap}>
      <Text style={styles.hint}>{lang === 'en'
        ? 'Opens Uber Eats search. The site will ask for a delivery address.'
        : '打开 Uber Eats 搜索页，由对方网站询问送餐地址。'}</Text>
      <SecondaryButton label={lang === 'en' ? 'Search Uber Eats' : '在 Uber Eats 搜索'} onPress={() => open(uberEatsSearchUrl(takeawayQuery))} />
      <SecondaryButton label={lang === 'en' ? 'Search takeaway on Google Maps' : '在谷歌地图搜外卖'} onPress={() => open(googleMapsSearchUrl(nearbyQuery('takeaway', place)))} />
      <SecondaryButton label={lang === 'en' ? 'Search takeaway on Apple Maps' : '在 Apple 地图搜外卖'} onPress={() => open(appleMapsSearchUrl(nearbyQuery('takeaway', place)))} />
    </Card>

    <SecondaryButton label={lang === 'en' ? 'Ate out? Log this meal' : '吃完了，去记一餐'} onPress={() => router.push('/quick-log')} />
  </Screen>;
}

const styles = StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800' },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  gap: { gap: spacing.md },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, paddingHorizontal: spacing.md, color: colors.ink, backgroundColor: colors.surfaceMuted },
  hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  current: { color: colors.ink, fontSize: 16, fontWeight: '800' },
});
