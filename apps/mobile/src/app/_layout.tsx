import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { SpaceGrotesk_500Medium, SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { useTranslation } from '@/i18n';
import { restoreSession } from '@/features/auth/api';
import { useAuthStore } from '@/store/auth-store';
import { fonts, useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1 } } }));
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
  });
  const status = useAuthStore((s) => s.status);
  const onboarded = useAuthStore((s) => Boolean(s.user?.onboardedAt));
  const { colors } = useTheme();
  const { t } = useTranslation();

  useEffect(() => {
    void restoreSession();
  }, []);

  const ready = fontsLoaded && status !== 'loading';
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  const navTheme = DefaultTheme;
  // A solid header background: without one, iOS 26 draws a transparent "glass" header
  // and the screen content starts underneath it.
  const withHeader = {
    headerShown: true,
    headerStyle: { backgroundColor: colors.background },
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'minimal' as const,
    headerTintColor: colors.primary,
    headerTitleStyle: { fontFamily: fonts.semibold, color: colors.text },
  };
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider
        value={{ ...navTheme, colors: { ...navTheme.colors, primary: colors.primary, background: colors.background } }}>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          {/* Signed in and set up → the tabs. Signed in, new → onboarding first. Signed out → sign-in / sign-up. */}
          <Stack.Protected guard={status === 'signedIn' && onboarded}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="plan/index" options={{ ...withHeader, title: t('plan.title') }} />
            <Stack.Screen name="accounts/index" options={{ ...withHeader, title: t('accounts.title') }} />
            <Stack.Screen name="accounts/new" options={{ ...withHeader, title: t('accounts.add') }} />
            <Stack.Screen name="accounts/[id]" options={{ ...withHeader, title: t('accounts.edit') }} />
            <Stack.Screen name="transactions/new" options={{ ...withHeader, title: t('transactions.add') }} />
            <Stack.Screen name="transactions/[id]" options={{ ...withHeader, title: t('transactions.edit') }} />
            <Stack.Screen name="budgets/index" options={{ ...withHeader, title: t('budgets.title') }} />
            <Stack.Screen name="budgets/edit" options={{ ...withHeader, title: t('budgets.editTitle') }} />
            <Stack.Screen name="subscriptions/index" options={{ ...withHeader, title: t('subscriptions.title') }} />
            <Stack.Screen name="savings/[kind]/[id]" options={{ ...withHeader, title: '' }} />
            <Stack.Screen name="savings/move" options={{ ...withHeader, title: '' }} />
            <Stack.Screen name="debts/[id]" options={{ ...withHeader, title: '' }} />
            <Stack.Screen name="debts/plan" options={{ ...withHeader, title: t('debts.planTitle') }} />
            <Stack.Screen name="inflation" options={{ ...withHeader, title: t('inflation.title') }} />
            <Stack.Screen name="zakat/index" options={{ ...withHeader, title: t('zakat.title') }} />
            <Stack.Screen name="zakat/settings" options={{ ...withHeader, title: t('zakat.settings') }} />
            <Stack.Screen name="zakat/asset" options={{ ...withHeader, title: '' }} />
            <Stack.Screen name="zakat/pay" options={{ ...withHeader, title: t('zakat.pay') }} />
            <Stack.Screen name="invest/profile" options={{ ...withHeader, title: t('invest.profileTitle') }} />
            <Stack.Screen name="invest/track-record" options={{ ...withHeader, title: t('invest.trackTitle') }} />
            <Stack.Screen name="invest/compare" options={{ ...withHeader, title: t('compare.title') }} />
            <Stack.Screen name="holdings/index" options={{ ...withHeader, title: t('holdings.title') }} />
            <Stack.Screen name="holdings/edit" options={{ ...withHeader, title: t('holdings.add') }} />
            <Stack.Screen name="holdings/sell" options={{ ...withHeader, title: t('holdings.sell.title') }} />
            <Stack.Screen name="alerts/index" options={{ ...withHeader, title: t('alerts.title') }} />
            <Stack.Screen name="alerts/new" options={{ ...withHeader, title: t('alerts.add') }} />
            <Stack.Screen name="my-data" options={{ ...withHeader, title: t('myData.title') }} />
          </Stack.Protected>
          <Stack.Protected guard={status === 'signedIn' && !onboarded}>
            <Stack.Screen name="onboarding/index" />
          </Stack.Protected>
          {/* Plan forms are used both in onboarding and later from "My monthly plan". */}
          <Stack.Protected guard={status === 'signedIn'}>
            <Stack.Screen name="plan/[kind]/[id]" options={{ ...withHeader, title: '' }} />
          </Stack.Protected>
          <Stack.Protected guard={status !== 'signedIn'}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
        </Stack>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
