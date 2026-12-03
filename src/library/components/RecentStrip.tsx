import { formatRelativeTime } from '../../shared/format';
import { createTranslator, type Language } from '../../shared/i18n';
import type { RecentItem } from '../../shared/types';

interface RecentStripProps {
  items: RecentItem[];
  language: Language;
  onOpenUrl: (url: string) => void;
}

export function RecentStrip({ items, language, onOpenUrl }: RecentStripProps) {
  const topTen = items.slice(0, 10);

  if (topTen.length === 0) {
    return null;
  }

  const tr = createTranslator(language);

  return (
    <section className="recent-strip" aria-label={tr('library.recentAria')}>
      <div className="recent-strip-header">
        <span className="recent-strip-title">
          {tr('library.recentTitle', { count: topTen.length })}
        </span>
        <span className="recent-strip-hint">{tr('library.recentHint')}</span>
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
            <span className="recent-chip-meta">
              {formatRelativeTime(item.openedAt, language)}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
