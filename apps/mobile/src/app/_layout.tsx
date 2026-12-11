// First, so every module below already has its strings.
import { i18n, i18nLanguage, phoneLocale, useI18n } from '@/lib/i18n';

import { BigShoulders_700Bold, BigShoulders_800ExtraBold, useFonts } from '@expo-google-fonts/big-shoulders';
import { InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold, InstrumentSans_700Bold } from '@expo-google-fonts/instrument-sans';
import { isPlaceholderHandle, needsTermsAcceptance } from '@closeteca/core';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useLocales } from 'expo-localization';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ToastHost } from '@/components/ui/bits';
import { startAuthListener, useAuth } from '@/lib/auth';
import { useLiveSync } from '@/lib/live';
import { useNotificationRouting } from '@/lib/notifications';
import { ShopPageReader } from '@/lib/page-reader';
import { useReminderEngine } from '@/lib/reminders';
import { useCloset } from '@/lib/store';
import { isDemoMode } from '@/lib/supabase';
import { useSyncEngine } from '@/lib/sync';
import { AppThemeProvider, useTheme } from '@/lib/theme';
import { useOutfitWidget } from '@/widget/use-outfit-widget';

void SplashScreen.preventAutoHideAsync();

function useHydrated() {
  const [hydrated, setHydrated] = useState(() => useCloset.persist.hasHydrated());
  useEffect(() => useCloset.persist.onFinishHydration(() => setHydrated(true)), []);
  return hydrated;
}

/**
 * Who is using the app decides which screens exist:
 * - no backend (demo mode): the app, always;
 * - signed out: the welcome and sign-in screens, or the app with the sample closet as a guest;
 * - signed in without a username or the current terms accepted: onboarding;
 * - signed in: the app, synced with the account.
 */
function useAccess() {
  const auth = useAuth((s) => s.status);
  const account = useCloset((s) => s.account);
  const guest = useCloset((s) => s.guest);
  const handle = useCloset((s) => s.profile.handle);
  const termsAccepted = useCloset((s) => !needsTermsAcceptance(s.profile));
  const signedIn = !isDemoMode && auth === 'signedIn' && account !== null;
  const needsOnboarding = signedIn && (handle === '' || isPlaceholderHandle(handle) || !termsAccepted);
  return {
    loading: auth === 'loading',
    signedIn,
    signedOut: !isDemoMode && auth === 'signedOut',
    needsOnboarding,
    inApp: isDemoMode || (signedIn ? !needsOnboarding : auth === 'signedOut' && guest),
  };
}

/**
 * Without an account (demo build or guest) the closet is the sample one: it speaks the app's
 * language, also after a change. Never in an account, where the names are the user's.
 */
function useDemoLanguage(sample: boolean) {
  const { locale } = useI18n();
  useEffect(() => {
    if (sample) useCloset.getState().localizeDemo(locale);
  }, [sample, locale]);
}

function useLanguageSync() {
  const pref = useCloset((s) => s.settings.language);
  // Re-read when the phone's language changes, or the app's own one in Android's settings.
  const phone = phoneLocale(useLocales());
  useEffect(() => {
    const next = i18nLanguage(pref === 'system' ? phone : pref);
    if (i18n.language !== next) void i18n.changeLanguage(next);
  }, [pref, phone]);
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    BigShoulders_700Bold,
    BigShoulders_800ExtraBold,
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
  });
  const hydrated = useHydrated();
  useLanguageSync();
  // The session is read after the closet is restored, so signing in/out acts on the real state.
  useEffect(() => (hydrated ? startAuthListener() : undefined), [hydrated]);
  const authLoading = useAuth((s) => s.status === 'loading');
  const ready = fontsLoaded && hydrated && !authLoading;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppThemeProvider>
        <Navigation />
      </AppThemeProvider>
    </GestureHandlerRootView>
  );
}

function Navigation() {
  const theme = useTheme();
  const access = useAccess();
  useSyncEngine(access.signedIn);
  useLiveSync(useCloset((s) => (access.signedIn ? (s.account?.userId ?? null) : null)));
  useNotificationRouting();
  useReminderEngine();
  useOutfitWidget();
  useDemoLanguage(useCloset((s) => isDemoMode || (s.guest && s.account === null)));
  const base = theme.name === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    dark: theme.name === 'dark',
    colors: {
      ...base.colors,
      primary: theme.colors.accent,
      background: theme.colors.bg,
      card: theme.colors.surface,
      text: theme.colors.text,
      border: theme.colors.line,
      notification: theme.colors.accent,
    },
  };
  const sheet = { presentation: 'formSheet' as const, sheetGrabberVisible: true, sheetCornerRadius: theme.radii.sheet, contentStyle: { backgroundColor: theme.colors.surface } };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={theme.name === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.bg } }}>
        <Stack.Protected guard={access.inApp} redirectTo={access.needsOnboarding ? '/onboarding' : '/welcome'}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="garment/[id]" />
          <Stack.Screen name="laundry" />
          <Stack.Screen name="trip" />
          <Stack.Screen name="wrapped" />
          <Stack.Screen name="diary" />
          <Stack.Screen name="should-i-buy" />
          <Stack.Screen name="review" />
          <Stack.Screen name="exits" />
          <Stack.Screen name="stats" />
          <Stack.Screen name="sell/[id]" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="friend/[id]" />
          <Stack.Screen name="search" />
          <Stack.Screen name="people" />
          <Stack.Screen name="questions" />
          <Stack.Screen name="activity" />
          <Stack.Screen name="moderation" />
          <Stack.Screen name="moderation/[id]" />
          <Stack.Screen name="camera" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          <Stack.Screen name="scan-review" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          <Stack.Screen name="import-link" options={{ ...sheet, sheetAllowedDetents: [0.6, 1] }} />
          <Stack.Screen name="filters" options={{ ...sheet, sheetAllowedDetents: [0.8, 1] }} />
          <Stack.Screen name="listing/[id]" options={{ ...sheet, sheetAllowedDetents: [0.85] }} />
          <Stack.Screen name="ask/[id]" options={{ ...sheet, sheetAllowedDetents: [0.55, 0.9] }} />
          <Stack.Screen name="answer/[id]" options={{ ...sheet, sheetAllowedDetents: [0.8, 1] }} />
          <Stack.Screen name="comments/[id]" options={{ ...sheet, sheetAllowedDetents: [0.6, 1] }} />
          <Stack.Screen name="report" options={{ ...sheet, sheetAllowedDetents: [0.7, 1] }} />
          <Stack.Screen name="leave/[id]" options={{ ...sheet, sheetAllowedDetents: [0.8, 1] }} />
          <Stack.Screen name="care/[id]" options={{ ...sheet, sheetAllowedDetents: [0.7, 1] }} />
        </Stack.Protected>
        <Stack.Protected guard={access.signedOut}>
          <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={access.needsOnboarding}>
          <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Screen name="auth-callback" options={{ animation: 'none' }} />
      </Stack>
      <ToastHost />
      <ShopPageReader />
    </ThemeProvider>
  );
}
