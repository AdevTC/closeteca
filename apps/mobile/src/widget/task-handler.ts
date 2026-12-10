import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { OUTFIT_WIDGET, outfitWidget } from './outfit-data';

/**
 * Android asks for the widget when it's added, resized and every 30 minutes (app.json), even
 * with the app closed: each time it's drawn again from the saved closet, so it never shows
 * yesterday's outfit. Taps open the app by themselves (OPEN_APP).
 */
export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps): Promise<void> {
  if (widgetInfo.widgetName !== OUTFIT_WIDGET) return;
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
  try {
    renderWidget(await outfitWidget(widgetInfo));
  } catch (e) {
    console.warn('[widget] could not draw', e);
  }
}
