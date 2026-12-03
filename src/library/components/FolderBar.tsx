import { createTranslator, type Language } from '../../shared/i18n';
import type { StoredFolder } from '../../shared/types';

export interface FolderStatusItem {
  folder: StoredFolder;
  permission: PermissionState;
  fileCount: number;
}

interface FolderBarProps {
  folders: FolderStatusItem[];
  language: Language;
  onReauthorize: (folderId: string) => void;
  onRemove: (folderId: string) => void;
}

export function FolderBar({
  folders,
  language,
  onReauthorize,
  onRemove,
}: FolderBarProps) {
  if (folders.length === 0) return null;
  const tr = createTranslator(language);

  return (
    <section className="folder-section" aria-label={tr('library.foldersAria')}>
      <div className="folder-list">
        {folders.map(({ folder, permission, fileCount }) => {
          const granted = permission === 'granted';
          return (
            <div
              key={folder.id}
              className={`folder-card ${granted ? '' : 'folder-card-warn'}`}
            >
              <div className="folder-info">
                <div className="folder-name" title={folder.name}>
                  {folder.name}
                </div>
                <div className="folder-meta">
                  <span className={`badge ${granted ? 'badge-ok' : 'badge-warn'}`}>
                    {granted
                      ? tr('library.folderGranted')
                      : tr('library.folderExpired')}
                  </span>
                  <span>{tr('library.folderFileCount', { count: fileCount })}</span>
                </div>
              </div>
              <div className="folder-actions">
                {!granted && (
                  <button
                    type="button"
                    className="btn btn-warn btn-sm"
                    onClick={() => onReauthorize(folder.id)}
                  >
                    {tr('library.reauthorize')}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  title={tr('library.removeFolderTitle')}
                  onClick={() => onRemove(folder.id)}
                >
                  {tr('library.removeFolder')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
