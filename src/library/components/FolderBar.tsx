import type { StoredFolder } from '../../shared/types';

export interface FolderStatusItem {
  folder: StoredFolder;
  permission: PermissionState;
  fileCount: number;
}

interface FolderBarProps {
  folders: FolderStatusItem[];
  onReauthorize: (folderId: string) => void;
  onRemove: (folderId: string) => void;
}

export function FolderBar({ folders, onReauthorize, onRemove }: FolderBarProps) {
  if (folders.length === 0) return null;

  return (
    <section className="folder-section" aria-label="已授权文件夹">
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
                    {granted ? '已授权' : '权限失效'}
                  </span>
                  <span>{fileCount} 个 HTML</span>
                </div>
              </div>
              <div className="folder-actions">
                {!granted && (
                  <button
                    type="button"
                    className="btn btn-warn btn-sm"
                    onClick={() => onReauthorize(folder.id)}
                  >
                    重新授权
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  title="从库中移除此文件夹"
                  onClick={() => onRemove(folder.id)}
                >
                  移除
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
