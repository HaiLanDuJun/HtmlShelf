import { describe, expect, it } from 'vitest';
import { MAX_RECENT_ITEMS, normalizeRecentUrl, upsertRecentItem } from '../recent';
import type { RecentItem } from '../types';

describe('recent list helpers', () => {
  it('strips hash fragments when normalizing URLs', () => {
    expect(normalizeRecentUrl('file:///D:/docs/spec.html#section-2')).toBe(
      'file:///D:/docs/spec.html'
    );
    expect(normalizeRecentUrl('file:///D:/docs/spec.html')).toBe(
      'file:///D:/docs/spec.html'
    );
  });

  it('deduplicates by URL (ignoring hash) and moves latest visit to head', () => {
    const initial: RecentItem[] = [
      { title: 'Spec A', url: 'file:///D:/a.html', openedAt: 100 },
      { title: 'Report B', url: 'file:///D:/b.html', openedAt: 200 },
    ];

    const updated = upsertRecentItem(initial, {
      title: 'Spec A Updated',
      url: 'file:///D:/a.html#intro',
      openedAt: 300,
    });

    expect(updated).toEqual([
      { title: 'Spec A Updated', url: 'file:///D:/a.html', openedAt: 300 },
      { title: 'Report B', url: 'file:///D:/b.html', openedAt: 200 },
    ]);
  });

  it('caps recent items at 30', () => {
    let list: RecentItem[] = [];
    for (let i = 1; i <= 35; i++) {
      list = upsertRecentItem(list, {
        title: `Doc ${i}`,
        url: `file:///D:/doc-${i}.html`,
        openedAt: i * 1000,
      });
    }

    expect(list).toHaveLength(MAX_RECENT_ITEMS);
    expect(list[0].url).toBe('file:///D:/doc-35.html');
    expect(list[list.length - 1].url).toBe('file:///D:/doc-6.html');
  });
});
