import { t, type Language } from './i18n';

const SIZE_UNITS: readonly Intl.NumberFormatOptions['unit'][] = [
  'byte',
  'kilobyte',
  'megabyte',
  'gigabyte',
];

export function formatFileSize(bytes: number, lang: Language = 'en'): string {
  const safeBytes = !Number.isFinite(bytes) || bytes < 0 ? 0 : bytes;
  let value = safeBytes;
  let unitIdx = 0;
  while (value >= 1024 && unitIdx < SIZE_UNITS.length - 1) {
    value /= 1024;
    unitIdx++;
  }

  const maxFractionDigits = unitIdx === 0 || value >= 100 ? 0 : 1;
  return new Intl.NumberFormat(lang, {
    style: 'unit',
    unit: SIZE_UNITS[unitIdx],
    unitDisplay: 'short',
    maximumFractionDigits: maxFractionDigits,
  }).format(value);
}

export function formatDateTime(timestamp: number, lang: Language = 'en'): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    return t(lang, 'common.unknownTime');
  }
  return new Intl.DateTimeFormat(lang, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(timestamp));
}

export function formatRelativeTime(timestamp: number, lang: Language = 'en'): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    return t(lang, 'common.never');
  }
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) {
    return t(lang, 'common.justNow');
  }

  const rtf = new Intl.RelativeTimeFormat(lang, {
    numeric: 'auto',
    style: 'short',
  });

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return rtf.format(-diffMin, 'minute');
  }

  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) {
    return rtf.format(-diffHour, 'hour');
  }

  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) {
    return rtf.format(-diffDay, 'day');
  }

  return formatDateTime(timestamp, lang);
}
