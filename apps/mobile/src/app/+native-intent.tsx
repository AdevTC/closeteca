import { isShareLink } from '@/lib/incoming-share';
import { noteStoreShots } from '@/lib/store-shots';

/**
 * Links the system opens the app with. A share from another app (closeteca://expo-sharing) opens the
 * import sheet, which reads what was shared. If the app was closed, it starts at home and
 * useWaitingShare opens the sheet on top, so closing it leaves you in the app; the guards send
 * you to sign in first if you need to.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  noteStoreShots(path);
  if (!isShareLink(path)) return path;
  return initial ? '/' : '/import-link';
}
