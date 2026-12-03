import { createTranslator, type Language, type MessageKey } from '../../shared/i18n';
import {
  makeTreeNodeKey,
  type AuthorizedFolderTree,
  type DirectorySelection,
  type DirectoryTreeNode,
} from '../../shared/tree';

export type ExpandPreset = 0 | 1 | 2 | 3 | 'all' | 'custom';

interface SidebarTreeProps {
  trees: AuthorizedFolderTree[];
  expandedKeys: Set<string>;
  activePreset: ExpandPreset;
  selectedNode: DirectorySelection | null;
  isolatedFolderId: string;
  language: Language;
  onRowClick: (selection: DirectorySelection, hasChildren: boolean) => void;
  onClearSelection: () => void;
  onExpandToDepth: (depth: 0 | 1 | 2 | 3 | 'all') => void;
  onCollapseSidebar: () => void;
}

const DEPTH_CONTROLS: {
  labelKey: MessageKey;
  titleKey: MessageKey;
  value: 1 | 2 | 3 | 'all' | 0;
}[] = [
  { labelKey: 'library.depth1', titleKey: 'library.depth1Title', value: 1 },
  { labelKey: 'library.depth2', titleKey: 'library.depth2Title', value: 2 },
  { labelKey: 'library.depth3', titleKey: 'library.depth3Title', value: 3 },
  { labelKey: 'library.depthAll', titleKey: 'library.depthAllTitle', value: 'all' },
  { labelKey: 'library.depthNone', titleKey: 'library.depthNoneTitle', value: 0 },
];

interface SubfolderRowProps {
  folderId: string;
  node: DirectoryTreeNode;
  depthLevel: number;
  expandedKeys: Set<string>;
  selectedNode: DirectorySelection | null;
  onRowClick: (selection: DirectorySelection, hasChildren: boolean) => void;
}

function SubfolderRow({
  folderId,
  node,
  depthLevel,
  expandedKeys,
  selectedNode,
  onRowClick,
}: SubfolderRowProps) {
  const nodeKey = makeTreeNodeKey(folderId, node.path);
  const hasChildren = node.folders.length > 0;
  const isExpanded = expandedKeys.has(nodeKey);
  const isSelected =
    selectedNode?.folderId === folderId && selectedNode?.dirPath === node.path;

  return (
    <div className="sidebar-node-group">
      <button
        type="button"
        className={`sidebar-row ${isSelected ? 'active' : ''}`}
        style={{ paddingLeft: `${10 + depthLevel * 14}px` }}
        aria-expanded={hasChildren ? isExpanded : undefined}
        title={node.path}
        onClick={() => onRowClick({ folderId, dirPath: node.path }, hasChildren)}
      >
        <span
          className={`sidebar-chevron ${hasChildren ? '' : 'invisible'}`}
          aria-hidden="true"
        >
          {isExpanded ? '▾' : '▸'}
        </span>
        <span className="sidebar-folder-icon" aria-hidden="true">
          📁
        </span>
        <span className="sidebar-node-name">{node.name}</span>
        <span className="sidebar-node-count">{node.fileCount}</span>
      </button>

      {hasChildren && isExpanded && (
        <div className="sidebar-children">
          {node.folders.map((child) => (
            <SubfolderRow
              key={makeTreeNodeKey(folderId, child.path)}
              folderId={folderId}
              node={child}
              depthLevel={depthLevel + 1}
              expandedKeys={expandedKeys}
              selectedNode={selectedNode}
              onRowClick={onRowClick}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function SidebarTree({
  trees,
  expandedKeys,
  activePreset,
  selectedNode,
  isolatedFolderId,
  language,
  onRowClick,
  onClearSelection,
  onExpandToDepth,
  onCollapseSidebar,
}: SidebarTreeProps) {
  const tr = createTranslator(language);

  return (
    <aside className="sidebar-pane" aria-label={tr('library.sidebarAria')}>
      <div className="sidebar-header">
        <span className="sidebar-title">{tr('library.sidebarTitle')}</span>
        <div className="sidebar-header-actions">
          {isolatedFolderId === 'all' && selectedNode !== null && (
            <button
              type="button"
              className="sidebar-text-btn"
              onClick={onClearSelection}
              title={tr('library.sidebarAllTitle')}
            >
              {tr('library.sidebarAllBtn')}
            </button>
          )}
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={onCollapseSidebar}
            title={tr('library.sidebarCollapseTitle')}
            aria-label={tr('library.sidebarCollapseTitle')}
          >
            «
          </button>
        </div>
      </div>

      <div className="sidebar-depth-bar" role="group" aria-label={tr('library.depthGroupAria')}>
        {DEPTH_CONTROLS.map((ctrl) => (
          <button
            key={String(ctrl.value)}
            type="button"
            className={`sidebar-depth-btn ${activePreset === ctrl.value ? 'active' : ''}`}
            title={tr(ctrl.titleKey)}
            onClick={() => onExpandToDepth(ctrl.value)}
          >
            {tr(ctrl.labelKey)}
          </button>
        ))}
      </div>

      <div className="sidebar-scroll">
        {trees.length === 0 ? (
          <div className="sidebar-empty">{tr('library.sidebarEmpty')}</div>
        ) : (
          trees.map((tree) => {
            const hasSubfolders = tree.root.folders.length > 0;
            const isExpanded = expandedKeys.has(tree.nodeKey);
            const isRootSelected =
              (selectedNode?.folderId === tree.folderId &&
                selectedNode?.dirPath === '') ||
              (selectedNode === null && isolatedFolderId === tree.folderId);

            return (
              <div key={tree.folderId} className="sidebar-root-group">
                <button
                  type="button"
                  className={`sidebar-row sidebar-root-row ${isRootSelected ? 'active' : ''}`}
                  style={{ paddingLeft: '8px' }}
                  aria-expanded={hasSubfolders ? isExpanded : undefined}
                  title={tr('library.rootTitle', { name: tree.folderName })}
                  onClick={() =>
                    onRowClick({ folderId: tree.folderId, dirPath: '' }, hasSubfolders)
                  }
                >
                  <span
                    className={`sidebar-chevron ${hasSubfolders ? '' : 'invisible'}`}
                    aria-hidden="true"
                  >
                    {isExpanded ? '▾' : '▸'}
                  </span>
                  <span className="sidebar-root-badge" aria-hidden="true">
                    {tr('library.rootBadge')}
                  </span>
                  <span className="sidebar-node-name">{tree.folderName}</span>
                  <span className="sidebar-node-count">{tree.fileCount}</span>
                </button>

                {hasSubfolders && isExpanded && (
                  <div className="sidebar-children">
                    {tree.root.folders.map((sub) => (
                      <SubfolderRow
                        key={makeTreeNodeKey(tree.folderId, sub.path)}
                        folderId={tree.folderId}
                        node={sub}
                        depthLevel={1}
                        expandedKeys={expandedKeys}
                        selectedNode={selectedNode}
                        onRowClick={onRowClick}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
