import { formatDateTime, formatFileSize } from '../../shared/format';
import type { IndexedHtmlItem } from '../../shared/types';

interface FileCardProps {
  item: IndexedHtmlItem;
  onOpen: (item: IndexedHtmlItem) => void;
}

export function FileCard({ item, onOpen }: FileCardProps) {
  const summary = item.description || item.headingsText;

  return (
    <button
      type="button"
      className="file-card"
      onClick={() => onOpen(item)}
      title={`点击打开 ${item.relativePath}`}
    >
      <div className="file-card-top">
        <h3 className="file-card-title">{item.title}</h3>
        <span className="file-card-folder-tag">{item.folderName}</span>
      </div>

      <p className={`file-card-desc ${summary ? '' : 'file-card-desc-muted'}`}>
        {summary || '暂无 meta 描述或章节标题'}
      </p>

      <div className="file-card-path" title={item.relativePath}>
        {item.relativePath}
      </div>

      <div className="file-card-footer">
        <span>{formatDateTime(item.lastModified)}</span>
        <span>{formatFileSize(item.size)}</span>
      </div>
    </button>
  );
}
