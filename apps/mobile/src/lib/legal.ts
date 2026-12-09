import { legalUrl, type LegalPage } from '@vaultrobe/core';
import * as WebBrowser from 'expo-web-browser';

/** The privacy policy, the terms or the deletion page, in an in-app browser. */
export function openLegal(page: LegalPage, locale: 'es' | 'en') {
  void WebBrowser.openBrowserAsync(legalUrl(page, locale));
}
