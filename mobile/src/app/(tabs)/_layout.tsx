import { Tabs } from 'expo-router';
import { ColorValue } from 'react-native';
import { Icon, type IconName } from '@/components/icons';
import { colors, english, overview } from '@/constants/theme';
import { t } from '@/i18n/messages';
import { useEnglishNav } from '@/services/english-nav';
import { useProfile } from '@/store/nutrition-store';

function TabIcon({ color, focused, name }: { color: ColorValue; focused: boolean; name: IconName }) {
  return <Icon name={name} color={String(color)} size={24} filled={focused} />;
}

export default function TabLayout() {
  const language = useProfile().profile.language;
  const englishNav = useEnglishNav();
  const three = language === 'en' && englishNav === 'three';
  return <Tabs screenOptions={{
    headerShown: false,
    tabBarActiveTintColor: overview.brand,
    tabBarInactiveTintColor: colors.inkMuted,
    tabBarStyle: { backgroundColor: language === 'en' ? english.background : overview.background, borderTopColor: overview.line, height: 78, paddingTop: 8, paddingBottom: 12, elevation: 0 },
    tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
  }}>
    <Tabs.Screen name="index" options={{ title: t(language, 'today'), tabBarIcon: (props) => <TabIcon {...props} name="home" /> }} />
    <Tabs.Screen name="search" options={{ title: t(language, three ? 'tabLibrary' : 'search'), tabBarIcon: (props) => <TabIcon {...props} name="utensils" /> }} />
    <Tabs.Screen name="progress" options={{ title: t(language, 'tabProgress'), href: three ? undefined : null, tabBarIcon: (props) => <TabIcon {...props} name="chart" /> }} />
    <Tabs.Screen name="recipes" options={{ title: t(language, 'recipes'), href: three ? null : undefined, tabBarIcon: (props) => <TabIcon {...props} name="book" /> }} />
    <Tabs.Screen name="log" options={{ title: t(language, 'log'), href: three ? null : undefined, tabBarIcon: (props) => <TabIcon {...props} name="list" /> }} />
    <Tabs.Screen name="profile" options={{ title: t(language, 'profile'), href: three ? null : undefined, tabBarIcon: (props) => <TabIcon {...props} name="person" /> }} />
  </Tabs>;
}
