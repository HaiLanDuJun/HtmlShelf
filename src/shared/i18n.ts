import { enMessages, type MessageKey } from './locales/en';
import { zhCNMessages } from './locales/zh-CN';
import type { Language } from './types';

export type { Language, MessageKey };
export { enMessages, zhCNMessages };

export const SUPPORTED_LANGUAGES: readonly Language[] = ['zh-CN', 'en'];

const DICTIONARIES: Record<Language, Record<string, string>> = {
  en: enMessages,
  'zh-CN': zhCNMessages,
};

/**
 * Infer default extension language from browser UI locale:
 * Chinese locales -> 'zh-CN'; all other locales -> 'en'.
 */
export function detectBrowserLanguage(explicitLocale?: string): Language {
  let raw = explicitLocale;
  if (raw === undefined) {
    if (typeof chrome !== 'undefined' && typeof chrome.i18n?.getUILanguage === 'function') {
      raw = chrome.i18n.getUILanguage();
    } else if (typeof navigator !== 'undefined') {
      raw = navigator.language;
    } else {
      raw = 'en';
    }
  }

  const normalized = (raw ?? '').trim().toLowerCase();
  return normalized.startsWith('zh') ? 'zh-CN' : 'en';
}

function interpolate(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, token: string) => {
    const value = params[token];
    return value === undefined ? match : String(value);
  });
}

/**
 * Look up a localized message by key, falling back to English (with console.warn)
 * if missing in the target dictionary.
 */
export function t(
  lang: Language,
  key: MessageKey | (string & {}),
  params?: Record<string, string | number>
): string {
  const dict = DICTIONARIES[lang];
  const direct = dict?.[key];
  if (direct !== undefined) {
    return interpolate(direct, params);
  }

  console.warn(`[i18n] Missing translation key "${key}" for locale "${lang}", falling back to "en".`);
  const fallback = DICTIONARIES.en[key];
  if (fallback !== undefined) {
    return interpolate(fallback, params);
  }

  return key;
}

export function createTranslator(lang: Language) {
  return (key: MessageKey, params?: Record<string, string | number>): string =>
    t(lang, key, params);
}

export function getMessageCount(): number {
  return Object.keys(enMessages).length;
}
