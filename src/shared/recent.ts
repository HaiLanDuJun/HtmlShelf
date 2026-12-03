import type { RecentItem } from './types';

export const MAX_RECENT_ITEMS = 30;

/**
 * Strip hash fragments so anchor jumps within the same local HTML file
 * are deduplicated into one recent entry.
 */
export function normalizeRecentUrl(rawUrl: string): string {
  const hashIndex = rawUrl.indexOf('#');
  return hashIndex >= 0 ? rawUrl.slice(0, hashIndex) : rawUrl;
}

/**
 * Upsert a visited HTML file at the head of the recent list, deduplicated by URL
 * and capped at `maxItems` (default 30).
 */
export function upsertRecentItem(
  existing: RecentItem[],
  incoming: RecentItem,
  maxItems: number = MAX_RECENT_ITEMS
): RecentItem[] {
  const normalizedUrl = normalizeRecentUrl(incoming.url);
  if (!normalizedUrl) return existing.slice(0, maxItems);

  const normalizedIncoming: RecentItem = {
    title: incoming.title.trim() || extractFallbackName(normalizedUrl),
    url: normalizedUrl,
    openedAt: incoming.openedAt,
  };

  const deduped = existing.filter((item) => normalizeRecentUrl(item.url) !== normalizedUrl);
  return [normalizedIncoming, ...deduped].slice(0, maxItems);
}

export function extractFallbackName(url: string): string {
  try {
    const withoutHash = normalizeRecentUrl(url);
    const segments = withoutHash.split('/').filter(Boolean);
    const last = segments[segments.length - 1] ?? withoutHash;
    return decodeURIComponent(last);
  } catch {
    return url;
  }
}
