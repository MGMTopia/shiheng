import AsyncStorage from '@react-native-async-storage/async-storage';
import { DefaultTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { colors } from '@/constants/theme';
import { AndroidUpdateGate } from '@/components/android-update-gate';
import { AppErrorBoundary } from '@/components/error-boundary';
import { CatalogProvider } from '@/data/catalog-provider';
import { NutritionProvider } from '@/store/nutrition-store';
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

export default function RootLayout() {
  return <AppErrorBoundary>
    <NutritionProvider>
      <CatalogProvider>
        <ThemeProvider value={appTheme}>
        <StatusBar style="dark" />
        <AppOpenMetric />
        <AndroidUpdateGate />
        <FirstUseGate />
        <Stack screenOptions={{ headerTintColor: colors.ink, headerStyle: { backgroundColor: colors.background }, headerShadowVisible: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="custom-food" options={{ title: '自定义食品', presentation: 'modal' }} />
          <Stack.Screen name="data" options={{ title: '备份与导出' }} />
          <Stack.Screen name="food-packs" options={{ title: '食品资料包' }} />
          <Stack.Screen name="trends" options={{ title: '饮食趋势' }} />
          <Stack.Screen name="scan" options={{ title: '扫描条码' }} />
          <Stack.Screen name="log-entry/[id]" options={{ title: '修改记录' }} />
          <Stack.Screen name="recipe/[id]" options={{ title: '套餐' }} />
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
          <Stack.Screen name="privacy" options={{ title: '隐私与数据' }} />
          <Stack.Screen name="feedback" options={{ title: '反馈' }} />
          <Stack.Screen name="metrics" options={{ title: '本地测试指标' }} />
          <Stack.Screen name="food/[id]" options={{ title: '' }} />
          <Stack.Screen name="ai-settings" options={{ title: 'AI 助手' }} />
          <Stack.Screen name="quick-log" options={{ title: 'AI 记一餐' }} />
          <Stack.Screen name="kitchen" options={{ title: '今晚做什么' }} />
          <Stack.Screen name="weekly" options={{ title: '本周小结' }} />
          <Stack.Screen name="drink" options={{ title: '奶茶调节' }} />
          <Stack.Screen name="plan" options={{ title: '本周菜单' }} />
          <Stack.Screen name="prep" options={{ title: '备餐分盒' }} />
          <Stack.Screen name="compare" options={{ title: '比一比' }} />
          <Stack.Screen name="overlay" options={{ title: '改正这条' }} />
          <Stack.Screen name="nearby" options={{ title: '附近' }} />
          <Stack.Screen name="restaurant" options={{ title: '' }} />
          <Stack.Screen name="recipe-edit" options={{ title: '' }} />
        </Stack>
        </ThemeProvider>
      </CatalogProvider>
    </NutritionProvider>
  </AppErrorBoundary>;
}
