/**
 * The landing's languages: the app's twelve interface languages
 * (App/src/i18n/index.ts SUPPORTED_LANGUAGES). Spanish is the default at "/", every
 * other language lives under "/<code>/". Copy: one JSON per language, same key tree as
 * en.json. Legal pages exist in Spanish and English only (legalBase).
 */
import es from './es.json';
import en from './en.json';
import pt from './pt.json';
import ca from './ca.json';
import fr from './fr.json';
import de from './de.json';
import it from './it.json';
import nl from './nl.json';
import ru from './ru.json';
import ja from './ja.json';
import ko from './ko.json';
import zh from './zh.json';

const translations = { es, en, pt, ca, fr, de, it, nl, ru, ja, ko, zh } as const;

export type Locale = keyof typeof translations;

/** Picker order: Spanish (the default) and English first, then as in the app. */
export const LOCALES: readonly Locale[] = ['es', 'en', 'pt', 'ca', 'fr', 'de', 'it', 'nl', 'ru', 'ja', 'ko', 'zh'];
export const DEFAULT_LOCALE: Locale = 'es';

/** Each language's name in itself (App LANGUAGE_NAMES). */
export const LANGUAGE_NAMES: Record<Locale, string> = {
  en: 'English',
  es: 'Español',
  pt: 'Português',
  ca: 'Català',
  fr: 'Français',
  de: 'Deutsch',
  it: 'Italiano',
  nl: 'Nederlands',
  ru: 'Русский',
  ja: '日本語',
  ko: '한국어',
  zh: '中文',
};

/** BCP 47 tag for <html lang> and hreflang (the app's Portuguese is Brazilian, its Chinese simplified). */
export const LANG_TAG: Record<Locale, string> = {
  en: 'en', es: 'es', pt: 'pt-BR', ca: 'ca', fr: 'fr', de: 'de', it: 'it', nl: 'nl', ru: 'ru', ja: 'ja', ko: 'ko', zh: 'zh-Hans',
};

/** Open Graph locale. */
export const OG_LOCALE: Record<Locale, string> = {
  en: 'en_US', es: 'es_AR', pt: 'pt_BR', ca: 'ca_ES', fr: 'fr_FR', de: 'de_DE', it: 'it_IT', nl: 'nl_NL', ru: 'ru_RU', ja: 'ja_JP', ko: 'ko_KR', zh: 'zh_CN',
};

export function t(locale: Locale) {
  return translations[locale];
}

/** The landing's path in a language: / for Spanish, /<code>/ for the rest. */
export function homePath(locale: Locale): string {
  return locale === DEFAULT_LOCALE ? '/' : `/${locale}/`;
}

/** Legal pages exist in Spanish (root) and English (/en); the other languages link to English. */
export function legalBase(locale: Locale): string {
  return locale === 'es' ? '' : '/en';
}

export function getLocaleFromUrl(url: URL): Locale {
  const [, lang] = url.pathname.split('/');
  return (LOCALES as readonly string[]).includes(lang) ? (lang as Locale) : DEFAULT_LOCALE;
}
