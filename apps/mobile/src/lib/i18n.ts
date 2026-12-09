import { en, es, type Locale } from '@vaultrobe/core';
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

export function deviceLocale(): Locale {
  const code = getLocales()[0]?.languageCode;
  return code === 'es' ? 'es' : code === 'en' ? 'en' : 'es';
}

export function resolveLocale(pref: LanguagePreference): Locale {
  return pref === 'system' ? deviceLocale() : pref;
}

void i18n.use(initReactI18next).init({
  resources: { es: { translation: es }, en: { translation: en } },
  lng: deviceLocale(),
  fallbackLng: 'es',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export { i18n };

/** `t` plus the active locale, typed to our two languages. */
export function useI18n() {
  const { t, i18n: instance } = useTranslation();
  const locale: Locale = instance.language === 'en' ? 'en' : 'es';
  return { t, locale };
}
