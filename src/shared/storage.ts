import { detectBrowserLanguage } from './i18n';
import { DEFAULT_SETTINGS, type RecentItem, type Settings } from './types';
import { MAX_RECENT_ITEMS, upsertRecentItem } from './recent';

export const STORAGE_KEYS = {
  SETTINGS: 'htmlshelf_settings',
  RECENT: 'htmlshelf_recent',
} as const;

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

export async function getSettings(): Promise<Settings> {
  const defaultLanguage = detectBrowserLanguage();
  if (!hasChromeStorage()) {
    return { ...DEFAULT_SETTINGS, language: defaultLanguage };
  }
  const result = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
  const raw = result[STORAGE_KEYS.SETTINGS] as Partial<Settings> | undefined;
  return {
    autoInjectOutline: raw?.autoInjectOutline ?? DEFAULT_SETTINGS.autoInjectOutline,
    defaultExpanded: raw?.defaultExpanded ?? DEFAULT_SETTINGS.defaultExpanded,
    fileClickBehavior:
      raw?.fileClickBehavior === 'new-tab' || raw?.fileClickBehavior === 'modal'
        ? raw.fileClickBehavior
        : DEFAULT_SETTINGS.fileClickBehavior,
    isolatedFolderId:
      typeof raw?.isolatedFolderId === 'string' && raw.isolatedFolderId.length > 0
        ? raw.isolatedFolderId
        : DEFAULT_SETTINGS.isolatedFolderId,
    sidebarCollapsed:
      typeof raw?.sidebarCollapsed === 'boolean'
        ? raw.sidebarCollapsed
        : DEFAULT_SETTINGS.sidebarCollapsed,
    language:
      raw?.language === 'zh-CN' || raw?.language === 'en'
        ? raw.language
        : defaultLanguage,
  };
}

export async function saveSettings(partial: Partial<Settings>): Promise<Settings> {
  const current = await getSettings();
  const next: Settings = {
    autoInjectOutline: partial.autoInjectOutline ?? current.autoInjectOutline,
    defaultExpanded: partial.defaultExpanded ?? current.defaultExpanded,
    fileClickBehavior: partial.fileClickBehavior ?? current.fileClickBehavior,
    isolatedFolderId: partial.isolatedFolderId ?? current.isolatedFolderId,
    sidebarCollapsed: partial.sidebarCollapsed ?? current.sidebarCollapsed,
    language: partial.language ?? current.language,
  };
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: next });
  }
  return next;
}

export async function getRecentItems(): Promise<RecentItem[]> {
  if (!hasChromeStorage()) {
    return [];
  }
  const result = await chrome.storage.local.get(STORAGE_KEYS.RECENT);
  const list = result[STORAGE_KEYS.RECENT];
  if (!Array.isArray(list)) return [];
  return list.filter(
    (item): item is RecentItem =>
      Boolean(item) &&
      typeof item.url === 'string' &&
      typeof item.title === 'string' &&
      typeof item.openedAt === 'number'
  );
}

export async function recordRecentVisit(item: RecentItem): Promise<RecentItem[]> {
  const current = await getRecentItems();
  const next = upsertRecentItem(current, item, MAX_RECENT_ITEMS);
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [STORAGE_KEYS.RECENT]: next });
  }
  return next;
}

export async function clearRecentItems(): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [STORAGE_KEYS.RECENT]: [] });
  }
}
