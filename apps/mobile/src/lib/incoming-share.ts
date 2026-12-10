import * as Sharing from 'expo-sharing';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

/**
 * "Share → Closeteca" from a shop's app or the browser (Android only for now: iOS needs a share
 * extension and an App Group, which need the Apple developer account).
 *
 * Android opens the app at closeteca://expo-sharing and +native-intent routes it: to the import sheet,
 * which reads the shared text here, or home first when the share started the app. expo-sharing keeps
 * the text until cleared, so a share that arrives while you are signed out waits until you are in
 * (useWaitingShare, in the tabs layout).
 */

/** The text another app shared: usually the product's name and its link. Empty when nothing waits. */
export function sharedText(): string {
  if (Platform.OS !== 'android') return '';
  try {
    return Sharing.getSharedPayloads()
      .filter((p) => p.shareType === 'text' || p.shareType === 'url')
      .map((p) => p.value.trim())
      .filter(Boolean)
      .join('\n');
  } catch {
    return '';
  }
}

export function clearSharedText(): void {
  if (Platform.OS !== 'android') return;
  try {
    Sharing.clearSharedPayloads();
  } catch {
    // Nothing to clear.
  }
}

/**
 * Whether a system link is a share arriving from another app (closeteca://expo-sharing). A pattern,
 * not `new URL()`: React Native's own URL throws on `hostname`.
 */
export function isShareLink(path: string): boolean {
  return /^[a-z][a-z0-9+.-]*:\/\/expo-sharing(?:[/?#]|$)/i.test(path);
}

/**
 * Opens the import sheet for a share that is waiting when the tabs appear: one that started the app
 * (it opens at home first), or one that arrived while you couldn't use the app yet (welcome, sign-in,
 * onboarding). Waiting for the tabs avoids racing the navigation that brings you into the app.
 * Shares into an app that is already open go straight to the sheet (+native-intent).
 */
export function useWaitingShare(): void {
  useEffect(() => {
    if (sharedText()) router.push('/import-link');
  }, []);
}

/** Calls `onText` with text shared while this screen is open (the app comes back to the front). */
export function useSharedTextWhileOpen(onText: (text: string) => void): void {
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const text = sharedText();
      if (!text) return;
      clearSharedText();
      onText(text);
    });
    return () => sub.remove();
  }, [onText]);
}
