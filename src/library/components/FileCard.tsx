import { formatDateTime, formatFileSize } from '../../shared/format';
import { t, type Language } from '../../shared/i18n';
import type { IndexedHtmlItem } from '../../shared/types';

interface FileCardProps {
  item: IndexedHtmlItem;
  language: Language;
  onOpen: (item: IndexedHtmlItem) => void;
}

export function FileCard({ item, language, onOpen }: FileCardProps) {
  const summary = item.description || item.headingsText;

  return (
    <button
      type="button"
      className="file-card"
      onClick={() => onOpen(item)}
      title={t(language, 'library.cardOpenTitle', { path: item.relativePath })}
    >
      <div className="file-card-top">
        <h3 className="file-card-title">{item.title}</h3>
        <span className="file-card-folder-tag">{item.folderName}</span>
      </div>

      <p className={`file-card-desc ${summary ? '' : 'file-card-desc-muted'}`}>
        {summary || t(language, 'library.cardNoDesc')}
      </p>

      <div className="file-card-path" title={item.relativePath}>
        {item.relativePath}
      </div>

      <div className="file-card-footer">
        <span>{formatDateTime(item.lastModified, language)}</span>
        <span>{formatFileSize(item.size, language)}</span>
      </div>
    </button>
  );
}
