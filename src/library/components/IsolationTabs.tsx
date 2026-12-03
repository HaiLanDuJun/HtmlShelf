import { t, type Language } from '../../shared/i18n';
import type { FolderStatusItem } from './FolderBar';

interface IsolationTabsProps {
  folders: FolderStatusItem[];
  totalFileCount: number;
  activeFolderId: string;
  language: Language;
  onSelect: (folderId: string) => void;
}

export function IsolationTabs({
  folders,
  totalFileCount,
  activeFolderId,
  language,
  onSelect,
}: IsolationTabsProps) {
  if (folders.length === 0) return null;

  return (
    <nav className="isolation-tabs" aria-label={t(language, 'library.isolationAria')}>
      <button
        type="button"
        className={`isolation-tab ${activeFolderId === 'all' ? 'active' : ''}`}
        onClick={() => onSelect('all')}
      >
        <span>{t(language, 'library.allFolders')}</span>
        <span className="isolation-tab-count">{totalFileCount}</span>
      </button>

      {folders.map(({ folder, fileCount }) => {
        const isActive = activeFolderId === folder.id;
        return (
          <button
            key={folder.id}
            type="button"
            className={`isolation-tab ${isActive ? 'active' : ''}`}
            onClick={() => onSelect(folder.id)}
            title={folder.name}
          >
            <span className="isolation-tab-name">{folder.name}</span>
            <span className="isolation-tab-count">{fileCount}</span>
          </button>
        );
      })}
    </nav>
  );
}
