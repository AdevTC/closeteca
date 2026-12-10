import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

import { shareLink } from './share';

/**
 * On the web there's no picture of the view (that would need html2canvas): the browser's share
 * sheet gets the title and the address instead.
 */
export async function shareViewImage(_view: RefObject<ComponentRef<typeof View> | null>, title: string): Promise<void> {
  await shareLink(title, globalThis.location?.href ?? '');
}
