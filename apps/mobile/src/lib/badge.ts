import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/** The number on the app icon: unread activity. Phones only. */
export async function setAppBadge(count: number): Promise<void> {
  if (Platform.OS === 'ios' || Platform.OS === 'android') await Notifications.setBadgeCountAsync(count).catch(() => false);
}
