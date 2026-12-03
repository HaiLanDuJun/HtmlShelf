import { formatRelativeTime } from '../../shared/format';
import type { RecentItem } from '../../shared/types';

interface RecentStripProps {
  items: RecentItem[];
  onOpenUrl: (url: string) => void;
}

export function RecentStrip({ items, onOpenUrl }: RecentStripProps) {
  const topTen = items.slice(0, 10);

  if (topTen.length === 0) {
    return null;
  }

  return (
    <section className="recent-strip" aria-label="最近打开的本地 HTML">
      <div className="recent-strip-header">
        <span className="recent-strip-title">最近打开（最近 {topTen.length} 条）</span>
        <span className="recent-strip-hint">点击直接在新标签页打开</span>
      </div>
      <div className="recent-chips">
        {topTen.map((item) => (
          <button
            key={item.url}
            type="button"
            className="recent-chip"
            title={`${item.title}\n${item.url}`}
            onClick={() => onOpenUrl(item.url)}
          >
            <span className="recent-chip-title">{item.title}</span>
            <span className="recent-chip-meta">{formatRelativeTime(item.openedAt)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
