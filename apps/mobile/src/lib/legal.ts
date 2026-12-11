import { legalUrl, WEATHER_CREDIT_URL, type LegalPage, type Locale } from '@closeteca/core';
import * as WebBrowser from 'expo-web-browser';

/** The privacy policy, the terms or the deletion page, in an in-app browser. */
export function openLegal(page: LegalPage, locale: Locale) {
  void WebBrowser.openBrowserAsync(legalUrl(page, locale));
}

/** Where the weather comes from: its licence asks for the credit. */
export function openWeatherCredit() {
  void WebBrowser.openBrowserAsync(WEATHER_CREDIT_URL);
}
