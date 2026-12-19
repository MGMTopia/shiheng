import { Tabs } from 'expo-router';
import { ColorValue } from 'react-native';
import { Icon, type IconName } from '@/components/icons';
import { colors } from '@/constants/theme';
import { t } from '@/i18n/messages';
import { useProfile } from '@/store/nutrition-store';

function TabIcon({ color, focused, name }: { color: ColorValue; focused: boolean; name: IconName }) {
  return <Icon name={name} color={String(color)} size={24} filled={focused} />;
}

export default function TabLayout() {
  const language = useProfile().profile.language;
  return <Tabs screenOptions={{
    headerShown: false,
    tabBarActiveTintColor: colors.brand,
    tabBarInactiveTintColor: colors.inkMuted,
    tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 78, paddingTop: 8, paddingBottom: 12, elevation: 0 },
    tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
  }}>
    <Tabs.Screen name="index" options={{ title: t(language, 'today'), tabBarIcon: (props) => <TabIcon {...props} name="home" /> }} />
    <Tabs.Screen name="search" options={{ title: t(language, 'search'), tabBarIcon: (props) => <TabIcon {...props} name="utensils" /> }} />
    <Tabs.Screen name="recipes" options={{ title: t(language, 'recipes'), tabBarIcon: (props) => <TabIcon {...props} name="book" /> }} />
    <Tabs.Screen name="log" options={{ title: t(language, 'log'), tabBarIcon: (props) => <TabIcon {...props} name="list" /> }} />
    <Tabs.Screen name="profile" options={{ title: t(language, 'profile'), tabBarIcon: (props) => <TabIcon {...props} name="person" /> }} />
  </Tabs>;
}
