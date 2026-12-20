import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';

import { en } from './en';

/** English only for now. When Arabic lands: add `ar` here and call I18nManager.forceRTL. */
const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
  initAsync: false, // resources are bundled, so load them right away (no blank first frame)
});

export const deviceLocale = getLocales()[0]?.languageTag ?? 'en-EG';

export { i18n, useTranslation };
