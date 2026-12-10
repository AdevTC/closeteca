import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';

import { i18n } from '@/lib/i18n';
import { useCloset } from '@/lib/store';

import { OUTFIT_WIDGET, outfitWidget } from './outfit-data';

function redraw(): void {
  void requestWidgetUpdate({ widgetName: OUTFIT_WIDGET, renderWidget: outfitWidget }).catch((e) => console.warn('[widget] update failed', e));
}

/**
 * Root layout: while the app is open, the home-screen widget follows every change to today's
 * outfit (logging what you wear, "show another", a new plan, a new garment, theme, language)
 * and is drawn again when the app comes back on a new day. Nothing happens without a widget.
 */
export function useOutfitWidget(): void {
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(redraw, 800);
    };
    soon();
    const unsubscribe = useCloset.subscribe((s, prev) => {
      if (
        s.garments !== prev.garments ||
        s.wearLogs !== prev.wearLogs ||
        s.plan !== prev.plan ||
        s.dayPins !== prev.dayPins ||
        s.todaySeed !== prev.todaySeed ||
        s.shuffledOn !== prev.shuffledOn ||
        s.settings.theme !== prev.settings.theme
      )
        soon();
    });
    // The language may change without the setting (the phone's, with "System").
    i18n.on('languageChanged', soon);
    // Leaving matters too: the phone may pause the app right after.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active' || state === 'background') soon();
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
      i18n.off('languageChanged', soon);
      appState.remove();
    };
  }, []);
}
