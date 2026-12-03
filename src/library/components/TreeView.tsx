import { formatDateTime, formatFileSize } from '../../shared/format';
import type { DirectoryTreeNode } from '../../shared/tree';
import type { IndexedHtmlItem } from '../../shared/types';

export type ExpandPreset = 0 | 1 | 2 | 3 | 'all' | 'custom';

interface TreeViewProps {
  tree: DirectoryTreeNode;
  expandedPaths: Set<string>;
  activePreset: ExpandPreset;
  isSearching: boolean;
  showFolderTag: boolean;
  onToggleFolder: (path: string) => void;
  onExpandToDepth: (depth: 0 | 1 | 2 | 3 | 'all') => void;
  onOpenFile: (item: IndexedHtmlItem) => void;
}

const EXPAND_BUTTONS: { label: string; value: 1 | 2 | 3 | 'all' | 0 }[] = [
  { label: '展开到第 1 层', value: 1 },
  { label: '展开到第 2 层', value: 2 },
  { label: '展开到第 3 层', value: 3 },
  { label: '全部展开', value: 'all' },
  { label: '全部收起', value: 0 },
];

interface CompactFileCardProps {
  item: IndexedHtmlItem;
  showFolderTag: boolean;
  onOpen: (item: IndexedHtmlItem) => void;
}

function CompactFileCard({ item, showFolderTag, onOpen }: CompactFileCardProps) {
  const summary = item.description || item.headingsText;

  return (
    <button
      type="button"
      className="tree-file-card"
      onClick={() => onOpen(item)}
      title={`点击查看 ${item.relativePath}`}
    >
      <div className="tree-file-main">
        <div className="tree-file-head">
          <span className="tree-file-title">{item.title}</span>
          {showFolderTag && (
            <span className="file-card-folder-tag">{item.folderName}</span>
          )}
        </div>
        <div className={`tree-file-desc ${summary ? '' : 'file-card-desc-muted'}`}>
          {summary || '暂无 meta 描述或章节标题'}
        </div>
      </div>
      <div className="tree-file-meta">
        <span className="tree-file-path" title={item.relativePath}>
          {item.fileName}
        </span>
        <span>{formatDateTime(item.lastModified)}</span>
        <span>{formatFileSize(item.size)}</span>
      </div>
    </button>
  );
}

interface FolderNodeProps {
  node: DirectoryTreeNode;
  expandedPaths: Set<string>;
  showFolderTag: boolean;
  onToggleFolder: (path: string) => void;
  onOpenFile: (item: IndexedHtmlItem) => void;
}

function FolderNode({
  node,
  expandedPaths,
  showFolderTag,
  onToggleFolder,
  onOpenFile,
}: FolderNodeProps) {
  const isExpanded = expandedPaths.has(node.path);

  return (
    <div className="tree-node">
      <button
        type="button"
        className={`tree-folder-row ${isExpanded ? 'tree-folder-expanded' : ''}`}
        onClick={() => onToggleFolder(node.path)}
        aria-expanded={isExpanded}
      >
        <span className="tree-chevron" aria-hidden="true">
          {isExpanded ? '▾' : '▸'}
        </span>
        <span className="tree-folder-icon" aria-hidden="true">
          📁
        </span>
        <span className="tree-folder-name" title={node.path}>
          {node.name}
        </span>
        <span className="tree-folder-count">{node.fileCount} 个文件</span>
      </button>

      {isExpanded && (
        <div className="tree-children">
          {node.files.map((file) => (
            <CompactFileCard
              key={file.id}
              item={file}
              showFolderTag={showFolderTag}
              onOpen={onOpenFile}
            />
          ))}
          {node.folders.map((child) => (
            <FolderNode
              key={child.path}
              node={child}
              expandedPaths={expandedPaths}
              showFolderTag={showFolderTag}
              onToggleFolder={onToggleFolder}
              onOpenFile={onOpenFile}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function TreeView({
  tree,
  expandedPaths,
  activePreset,
  isSearching,
  showFolderTag,
  onToggleFolder,
  onExpandToDepth,
  onOpenFile,
}: TreeViewProps) {
  return (
    <section className="tree-container" aria-label="目录层级视图">
      <div className="tree-controls">
        <div className="tree-control-buttons">
          {EXPAND_BUTTONS.map((btn) => {
            const isActive = !isSearching && activePreset === btn.value;
            return (
              <button
                key={String(btn.value)}
                type="button"
                className={`btn btn-sm ${isActive ? 'btn-primary' : ''}`}
                onClick={() => onExpandToDepth(btn.value)}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
        {isSearching && (
          <span className="tree-search-note">
            搜索中：已自动展开命中文件的全部祖先目录（清空搜索恢复原状态）
          </span>
        )}
      </div>

      <div className="tree-root-list">
        {tree.files.map((file) => (
          <CompactFileCard
            key={file.id}
            item={file}
            showFolderTag={showFolderTag}
            onOpen={onOpenFile}
          />
        ))}

        {tree.folders.map((folderNode) => (
          <FolderNode
            key={folderNode.path}
            node={folderNode}
            expandedPaths={expandedPaths}
            showFolderTag={showFolderTag}
            onToggleFolder={onToggleFolder}
            onOpenFile={onOpenFile}
          />
        ))}
      </div>
    </section>
  );
}
