import { Platform, Share } from 'react-native';

import { toast } from './feedback';
import { i18n } from './i18n';

/**
 * Native share sheet; on the web, the browser's share sheet where there is one, otherwise the
 * link goes to the clipboard.
 */
export async function shareLink(message: string, url: string): Promise<void> {
  if (Platform.OS !== 'web') {
    await Share.share(Platform.OS === 'ios' ? { message, url } : { message }).catch(() => {});
    return;
  }
  const nav = globalThis.navigator as (Navigator & { share?: (data: ShareData) => Promise<void> }) | undefined;
  if (nav?.share) {
    await nav.share({ text: message, url }).catch(() => {});
    return;
  }
  await nav?.clipboard?.writeText(url).then(
    () => toast(i18n.t('social.linkCopied')),
    () => {},
  );
}

/**
 * Plain text to another app (an ad for Vinted, say): the share sheet, or on the web the browser's
 * share sheet where there is one, otherwise the clipboard with `copied` as the toast.
 */
export async function shareText(message: string, copied: string): Promise<void> {
  if (Platform.OS !== 'web') {
    await Share.share({ message }).catch(() => {});
    return;
  }
  const nav = globalThis.navigator as (Navigator & { share?: (data: ShareData) => Promise<void> }) | undefined;
  if (nav?.share) {
    await nav.share({ text: message }).catch(() => {});
    return;
  }
  await nav?.clipboard?.writeText(message).then(
    () => toast(copied),
    () => {},
  );
}
