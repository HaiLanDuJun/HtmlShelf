import { describe, expect, it, vi } from 'vitest';
import { formatDateTime, formatFileSize, formatRelativeTime } from '../format';
import {
  detectBrowserLanguage,
  enMessages,
  getMessageCount,
  t,
  zhCNMessages,
} from '../i18n';

describe('i18n module', () => {
  it('resolves localized messages in zh-CN and en with parameter interpolation', () => {
    expect(t('en', 'library.addFolder')).toBe('+ Add folder');
    expect(t('zh-CN', 'library.addFolder')).toBe('+ 添加文件夹');
    expect(t('en', 'library.includeSubfolders')).toBe('Include subfolders');
    expect(t('zh-CN', 'library.includeSubfolders')).toBe('含子文件夹');
    expect(t('en', 'library.lastIndexed', { time: 'Dec 3, 11:45' })).toBe(
      'Last indexed: Dec 3, 11:45'
    );
    expect(t('zh-CN', 'library.recentTitle', { count: 5 })).toBe(
      '最近打开（最近 5 条）'
    );
  });

  it('falls back to English and emits console.warn on missing keys', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      // Simulate missing key in zh-CN dictionary while present in en
      const original = zhCNMessages['library.githubLabel'];
      delete (zhCNMessages as Record<string, string>)['library.githubLabel'];
      try {
        expect(t('zh-CN', 'library.githubLabel')).toBe('GitHub');
        expect(warnSpy).toHaveBeenCalledTimes(1);
      } finally {
        (zhCNMessages as Record<string, string>)['library.githubLabel'] = original;
      }

      // Completely unknown key returns the key itself and warns
      expect(t('zh-CN', 'unknown.missingKey')).toBe('unknown.missingKey');
      expect(warnSpy).toHaveBeenCalledTimes(2);
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('infers initial language from browser UI locale', () => {
    expect(detectBrowserLanguage('zh')).toBe('zh-CN');
    expect(detectBrowserLanguage('zh-CN')).toBe('zh-CN');
    expect(detectBrowserLanguage('zh-TW')).toBe('zh-CN');
    expect(detectBrowserLanguage('zh-HK')).toBe('zh-CN');
    expect(detectBrowserLanguage('ZH_cn')).toBe('zh-CN');

    expect(detectBrowserLanguage('en')).toBe('en');
    expect(detectBrowserLanguage('en-US')).toBe('en');
    expect(detectBrowserLanguage('ja')).toBe('en');
    expect(detectBrowserLanguage('fr-FR')).toBe('en');
    expect(detectBrowserLanguage('')).toBe('en');
  });

  it('keeps complete non-empty key parity between en and zh-CN dictionaries', () => {
    const enKeys = Object.keys(enMessages).sort();
    const zhKeys = Object.keys(zhCNMessages).sort();

    expect(zhKeys).toEqual(enKeys);
    expect(getMessageCount()).toBe(enKeys.length);
    expect(enKeys.length).toBeGreaterThan(80);

    for (const key of enKeys) {
      expect(enMessages[key as keyof typeof enMessages].trim().length).toBeGreaterThan(0);
      expect(zhCNMessages[key as keyof typeof zhCNMessages].trim().length).toBeGreaterThan(0);
    }
  });

  it('formats file size, date time, and relative time via Intl according to language', () => {
    const ts = new Date('2026-12-03T11:30:00').getTime();

    expect(formatFileSize(2048, 'en')).toContain('2');
    expect(formatFileSize(2048, 'zh-CN')).toBeTruthy();

    expect(formatDateTime(0, 'en')).toBe('Unknown');
    expect(formatDateTime(0, 'zh-CN')).toBe('未知时间');

    const enDate = formatDateTime(ts, 'en');
    const zhDate = formatDateTime(ts, 'zh-CN');
    expect(enDate).not.toBe(zhDate);

    expect(formatRelativeTime(0, 'en')).toBe('Never');
    expect(formatRelativeTime(0, 'zh-CN')).toBe('从未');
    expect(formatRelativeTime(Date.now() - 5000, 'en')).toBe('Just now');
    expect(formatRelativeTime(Date.now() - 5000, 'zh-CN')).toBe('刚刚');
  });
});
