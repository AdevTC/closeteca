import { LOCALE_TAGS, LOCALES, MESSAGES, pickLocale, toLocale, type es, type Locale } from '@closeteca/core';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';

import type { LanguagePreference } from './store';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof es };
  }
}

/** The first of the phone's languages we speak; English if we speak none of them. */
export function deviceLocale(): Locale {
  return phoneLocale(getLocales());
}

/** The same, from a list the caller already has (`useLocales()`, which updates on a change). */
export const phoneLocale = (locales: { languageCode: string | null }[]): Locale => pickLocale(locales.map((l) => l.languageCode));

export function resolveLocale(pref: LanguagePreference): Locale {
  return pref === 'system' ? deviceLocale() : pref;
}

/**
 * i18next picks plural forms by the language it is given, so each language goes in under its full
 * tag: plain "pt" would follow Brazil, where "0 peça" is singular.
 */
export const i18nLanguage = (locale: Locale) => LOCALE_TAGS[locale];

void i18n.use(initReactI18next).init({
  resources: Object.fromEntries(LOCALES.map((l) => [i18nLanguage(l), { translation: MESSAGES[l] }])),
  lng: i18nLanguage(deviceLocale()),
  fallbackLng: i18nLanguage('es'),
  load: 'currentOnly',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export { i18n };

/** The language i18next is speaking right now. */
export const currentLocale = (): Locale => toLocale(i18n.language) ?? 'en';

/** `t` plus the active locale. */
export function useI18n() {
  const { t, i18n: instance } = useTranslation();
  const locale: Locale = toLocale(instance.language) ?? 'en';
  return { t, locale };
}
