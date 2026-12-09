import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { refreshActivity } from './activity';
import { i18n } from './i18n';
import { accountId, useVault } from './store';
import { supabase } from './supabase';
import { check } from './sync';

// Push notifications on iOS and Android (Expo push service). The server decides what to send
// (activity + push_prefs); this file asks permission, registers the device and opens what was tapped.

export const pushSupported = Platform.OS === 'ios' || Platform.OS === 'android';
const CHANNEL = 'social';

/**
 * on: this device receives notifications. off: not turned on here. denied: the phone's settings
 * block them. unavailable: this build can't get a token (no EAS project, Expo Go on Android).
 * unsupported: web.
 */
export type PushState = 'on' | 'off' | 'denied' | 'unavailable' | 'unsupported';

if (pushSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true }),
  });
}

function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

const localeTag = (): 'es' | 'en' => (i18n.language === 'en' ? 'en' : 'es');

/** Android needs the channel before the permission prompt and before a token. */
async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: i18n.t('notifications.channel'),
    importance: AndroidImportance.HIGH,
  });
}

async function register(): Promise<PushState> {
  const id = projectId();
  if (!id || !supabase || !accountId()) return 'unavailable';
  let token: string;
  try {
    token = (await Notifications.getExpoPushTokenAsync({ projectId: id })).data;
  } catch {
    return 'unavailable';
  }
  check(await supabase.rpc('register_push_token', { p_token: token, p_platform: Platform.OS, p_locale: localeTag() }));
  useVault.getState().setPushToken(token);
  return 'on';
}

/** Asks permission if it still can, then registers this device for the signed-in account. */
export async function enablePush(): Promise<PushState> {
  if (!pushSupported) return 'unsupported';
  await ensureChannel();
  let permission = await Notifications.getPermissionsAsync();
  if (permission.status !== 'granted' && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
  if (permission.status !== 'granted') return 'denied';
  return register();
}

/** Stops sending to this device (on sign-out too). */
export async function disablePush(): Promise<void> {
  const token = useVault.getState().settings.pushToken;
  useVault.getState().setPushToken(null);
  if (token && supabase && accountId()) await supabase.rpc('unregister_push_token', { p_token: token });
}

/** At launch and on sign-in: keeps the token and language current, without asking anything. */
export async function refreshPush(): Promise<void> {
  if (!pushSupported || !useVault.getState().settings.pushToken || !accountId()) return;
  const permission = await Notifications.getPermissionsAsync();
  if (permission.status !== 'granted') return;
  await ensureChannel();
  await register();
}

/** This device's state, re-read when the screen gains focus (the user may change it in Settings). */
export function usePushState(): PushState {
  const token = useVault((s) => s.settings.pushToken);
  const [permission, setPermission] = useState<'granted' | 'denied' | 'undetermined' | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!pushSupported) return;
      let alive = true;
      Notifications.getPermissionsAsync().then(
        (p) => alive && setPermission(p.status === 'granted' ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied'),
        () => alive && setPermission(null),
      );
      return () => {
        alive = false;
      };
    }, []),
  );
  if (!pushSupported) return 'unsupported';
  if (!projectId()) return 'unavailable';
  if (permission === 'denied') return 'denied';
  return token && permission === 'granted' ? 'on' : 'off';
}

/** Root layout: opens what a tapped notification points at and refreshes activity on arrival. */
export function useNotificationRouting(): void {
  useEffect(() => {
    if (!pushSupported) return;
    const open = (n: Notifications.Notification) => {
      const url = n.request.content.data?.url;
      Notifications.clearLastNotificationResponse();
      void refreshActivity().catch(() => {});
      if (typeof url === 'string' && url.startsWith('/')) router.push(url as Href);
    };
    const last = Notifications.getLastNotificationResponse();
    if (last?.notification) open(last.notification);
    const tapped = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification));
    const received = Notifications.addNotificationReceivedListener(() => void refreshActivity().catch(() => {}));
    void refreshPush().catch(() => {});
    return () => {
      tapped.remove();
      received.remove();
    };
  }, []);
}
