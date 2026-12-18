import type { LanguageCode } from '../types/tomox.ts';
import { ar, type TranslationDict } from './ar.ts';
import { en } from './en.ts';
import { tr } from './tr.ts';

export const TRANSLATIONS: Record<LanguageCode, TranslationDict> = {
  ar,
  en,
  tr,
};

export const LANGUAGE_META: Record<LanguageCode, { label: string; dir: 'rtl' | 'ltr'; locale: string }> = {
  ar: { label: 'العربية', dir: 'rtl', locale: 'ar-SA' },
  en: { label: 'English', dir: 'ltr', locale: 'en-US' },
  tr: { label: 'Türkçe', dir: 'ltr', locale: 'tr-TR' },
};

export function formatLocalizedNumber(value: number, lang: LanguageCode): string {
  return new Intl.NumberFormat(LANGUAGE_META[lang].locale).format(value);
}

export function formatLocalizedDate(iso: string, lang: LanguageCode): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(LANGUAGE_META[lang].locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatLocalizedCurrency(units: number, currency: string, lang: LanguageCode): string {
  if (currency === 'TMX') {
    return `${formatLocalizedNumber(units, lang)} TMX`;
  }
  try {
    return new Intl.NumberFormat(LANGUAGE_META[lang].locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(units / 100);
  } catch {
    return `${formatLocalizedNumber(units, lang)} ${currency}`;
  }
}
