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
  onRowClick: (selection: DirectorySelection, hasChildren: boolean) => void;
  onClearSelection: () => void;
  onExpandToDepth: (depth: 0 | 1 | 2 | 3 | 'all') => void;
  onCollapseSidebar: () => void;
}

const DEPTH_CONTROLS: { label: string; title: string; value: 1 | 2 | 3 | 'all' | 0 }[] = [
  { label: '1层', title: '展开到第 1 层', value: 1 },
  { label: '2层', title: '展开到第 2 层', value: 2 },
  { label: '3层', title: '展开到第 3 层', value: 3 },
  { label: '全展', title: '全部展开', value: 'all' },
  { label: '全收', title: '全部收起', value: 0 },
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
  onRowClick,
  onClearSelection,
  onExpandToDepth,
  onCollapseSidebar,
}: SidebarTreeProps) {
  return (
    <aside className="sidebar-pane" aria-label="目录树导航">
      <div className="sidebar-header">
        <span className="sidebar-title">目录导航</span>
        <div className="sidebar-header-actions">
          {isolatedFolderId === 'all' && selectedNode !== null && (
            <button
              type="button"
              className="sidebar-text-btn"
              onClick={onClearSelection}
              title="查看当前隔离范围全部文件"
            >
              全部
            </button>
          )}
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={onCollapseSidebar}
            title="收起目录树栏"
            aria-label="收起目录树栏"
          >
            «
          </button>
        </div>
      </div>

      <div className="sidebar-depth-bar" role="group" aria-label="树展开层级控制">
        {DEPTH_CONTROLS.map((ctrl) => (
          <button
            key={String(ctrl.value)}
            type="button"
            className={`sidebar-depth-btn ${activePreset === ctrl.value ? 'active' : ''}`}
            title={ctrl.title}
            onClick={() => onExpandToDepth(ctrl.value)}
          >
            {ctrl.label}
          </button>
        ))}
      </div>

      <div className="sidebar-scroll">
        {trees.length === 0 ? (
          <div className="sidebar-empty">暂无目录</div>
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
                  title={`${tree.folderName}（点击选中并展开/收起）`}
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
                    根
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
