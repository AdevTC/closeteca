import { legalUrl, type LegalPage, type Locale } from '@closeteca/core';
import * as WebBrowser from 'expo-web-browser';

/** The privacy policy, the terms or the deletion page, in an in-app browser. */
export function openLegal(page: LegalPage, locale: Locale) {
  void WebBrowser.openBrowserAsync(legalUrl(page, locale));
}
