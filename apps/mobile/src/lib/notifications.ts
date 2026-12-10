import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { refreshActivity } from './activity';
import { currentLocale, i18n } from './i18n';
import { accountId, useCloset } from './store';
import { supabase } from './supabase';
import { check } from './sync';

// Notifications on iOS and Android. Push (Expo push service): the server decides what to send
// (activity + push_prefs); this file asks permission, registers the device and opens what was
// tapped. Local reminders (reminders.ts) share the permission and the tap handling.

export const pushSupported = Platform.OS === 'ios' || Platform.OS === 'android';
const CHANNEL = 'social';
export const REMINDER_CHANNEL = 'reminders';

export type Permission = 'granted' | 'denied' | 'undetermined';
const granted = new Set<() => void>();
/** Called whenever the user grants permission from inside the app. */
export function onPermissionGranted(listener: () => void): () => void {
  granted.add(listener);
  return () => granted.delete(listener);
}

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

/** Android needs the channels before the permission prompt, a token or a scheduled reminder. */
export async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: i18n.t('notifications.channel'), importance: AndroidImportance.HIGH });
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, { name: i18n.t('reminders.channel'), importance: AndroidImportance.DEFAULT });
}

/** Asks for permission if the phone still lets us; true when notifications are allowed. */
export async function askPermission(): Promise<boolean> {
  if (!pushSupported) return false;
  await ensureChannels();
  let permission = await Notifications.getPermissionsAsync();
  if (permission.status !== 'granted' && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync();
    if (permission.status === 'granted') for (const listener of granted) listener();
  }
  return permission.status === 'granted';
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
  check(await supabase.rpc('register_push_token', { p_token: token, p_platform: Platform.OS, p_locale: currentLocale() }));
  useCloset.getState().setPushToken(token);
  return 'on';
}

/** Asks permission if it still can, then registers this device for the signed-in account. */
export async function enablePush(): Promise<PushState> {
  if (!pushSupported) return 'unsupported';
  if (!(await askPermission())) return 'denied';
  return register();
}

/** Stops sending to this device (on sign-out too). */
export async function disablePush(): Promise<void> {
  const token = useCloset.getState().settings.pushToken;
  useCloset.getState().setPushToken(null);
  if (token && supabase && accountId()) await supabase.rpc('unregister_push_token', { p_token: token });
}

/** At launch, on sign-in and when the language changes: keeps the token and its language current. */
export async function refreshPush(): Promise<void> {
  if (!pushSupported || !useCloset.getState().settings.pushToken || !accountId()) return;
  const permission = await Notifications.getPermissionsAsync();
  if (permission.status !== 'granted') return;
  await ensureChannels();
  await register();
}

/**
 * The phone's permission, re-read when the screen gains focus (the user may change it in Settings)
 * and after asking. null while unknown and on web.
 */
export function usePermission(): Permission | null {
  const [permission, setPermission] = useState<Permission | null>(null);
  const read = useCallback(() => {
    if (!pushSupported) return () => {};
    let alive = true;
    Notifications.getPermissionsAsync().then(
      (p) => alive && setPermission(p.status === 'granted' ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied'),
      () => alive && setPermission(null),
    );
    return () => {
      alive = false;
    };
  }, []);
  useFocusEffect(read);
  useEffect(() => onPermissionGranted(() => setPermission('granted')), []);
  return permission;
}

/** This device's push state. */
export function usePushState(): PushState {
  const token = useCloset((s) => s.settings.pushToken);
  const permission = usePermission();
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
    // Another language: the channels take its names and the server writes in it from now on.
    const relabel = () => void refreshPush().catch(() => {});
    i18n.on('languageChanged', relabel);
    return () => {
      tapped.remove();
      received.remove();
      i18n.off('languageChanged', relabel);
    };
  }, []);
}
