import AsyncStorage from '@react-native-async-storage/async-storage';
import { DefaultTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { colors, english, fonts, overview } from '@/constants/theme';
import { AndroidUpdateGate } from '@/components/android-update-gate';
import { AppAlertHost } from '@/components/app-alert';
import { AppErrorBoundary } from '@/components/error-boundary';
import { CatalogProvider } from '@/data/catalog-provider';
import { EntrySnapshotKeeper } from '@/components/entry-snapshot-keeper';
import { t } from '@/i18n/messages';
import { NutritionProvider, useProfile } from '@/store/nutrition-store';
import { incrementLocalMetric } from '@/services/local-metrics';

const ONBOARDING_KEY = '@shiheng/onboarding-complete/v1';

const appTheme = {
  ...DefaultTheme,
  dark: false,
  colors: { ...DefaultTheme.colors, primary: colors.brand, background: colors.background, card: colors.surface, text: colors.ink, border: colors.border, notification: colors.amber },
};

function FirstUseGate() {
  const segments = useSegments();
  const router = useRouter();
  const currentRoute = segments[0];
  const publicRoute = currentRoute === 'onboarding' || currentRoute === 'privacy' || currentRoute === 'feedback';

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(ONBOARDING_KEY).catch(() => null).then((value) => {
      if (!active) return;
      if (value !== 'done' && !publicRoute) router.replace('/onboarding');
    });
    return () => { active = false; };
  }, [publicRoute, router]);
  return null;
}

function AppOpenMetric() {
  useEffect(() => { incrementLocalMetric('app_opened').catch(() => undefined); }, []);
  return null;
}

function AppStack() {
  const language = useProfile().profile.language;
  const en = language === 'en';
  const background = en ? english.background : overview.background;
  return <Stack screenOptions={{
    headerTintColor: overview.ink, headerStyle: { backgroundColor: background }, headerShadowVisible: en, contentStyle: { backgroundColor: background },
    headerTitleStyle: en ? { fontFamily: fonts.serif, fontWeight: '600', fontSize: 19 } : undefined,
  }}>
    <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    <Stack.Screen name="custom-food" options={{ title: t(language, 'stackCustomFood'), presentation: 'modal' }} />
    <Stack.Screen name="data" options={{ title: t(language, 'stackData') }} />
    <Stack.Screen name="food-packs" options={{ title: t(language, 'stackFoodPacks') }} />
    <Stack.Screen name="trends" options={{ title: t(language, 'stackTrends') }} />
    <Stack.Screen name="scan" options={{ title: t(language, 'stackScan') }} />
    <Stack.Screen name="log-entry/[id]" options={{ title: t(language, 'stackLogEntry') }} />
    <Stack.Screen name="recipe/[id]" options={{ title: t(language, 'stackRecipe') }} />
    <Stack.Screen name="onboarding" options={{ headerShown: false }} />
    <Stack.Screen name="privacy" options={{ title: t(language, 'stackPrivacy') }} />
    <Stack.Screen name="feedback" options={{ title: t(language, 'stackFeedback') }} />
    <Stack.Screen name="metrics" options={{ title: t(language, 'stackMetrics') }} />
    <Stack.Screen name="food/[id]" options={{ title: '' }} />
    <Stack.Screen name="ai-settings" options={{ title: t(language, 'stackAi') }} />
    <Stack.Screen name="quick-log" options={{ title: t(language, 'stackQuickLog') }} />
    <Stack.Screen name="repeat-meal" options={{ title: t(language, 'repeatTitle') }} />
    <Stack.Screen name="review-draft" options={{ title: t(language, 'reviewDraftTitle') }} />
    <Stack.Screen name="kitchen" options={{ title: t(language, 'stackKitchen') }} />
    <Stack.Screen name="weekly" options={{ title: t(language, 'stackWeekly') }} />
    <Stack.Screen name="drink" options={{ title: t(language, 'stackDrink') }} />
    <Stack.Screen name="plan" options={{ title: t(language, 'stackPlan') }} />
    <Stack.Screen name="prep" options={{ title: t(language, 'stackPrep') }} />
    <Stack.Screen name="compare" options={{ title: t(language, 'stackCompare') }} />
    <Stack.Screen name="overlay" options={{ title: t(language, 'stackOverlay') }} />
    <Stack.Screen name="nearby" options={{ title: t(language, 'stackNearby') }} />
    <Stack.Screen name="restaurant" options={{ title: '' }} />
    <Stack.Screen name="recipe-edit" options={{ title: '' }} />
  </Stack>;
}

export default function RootLayout() {
  return <AppErrorBoundary>
    <NutritionProvider>
      <CatalogProvider>
        <ThemeProvider value={appTheme}>
        <StatusBar style="dark" />
        <AppOpenMetric />
        <EntrySnapshotKeeper />
        <AndroidUpdateGate />
        <FirstUseGate />
        <AppStack />
        <AppAlertHost />
        </ThemeProvider>
      </CatalogProvider>
    </NutritionProvider>
  </AppErrorBoundary>;
}
