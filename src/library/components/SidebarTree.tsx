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
  onToggleExpand: (nodeKey: string) => void;
  onExpandToDepth: (depth: 0 | 1 | 2 | 3 | 'all') => void;
  onSelectNode: (selection: DirectorySelection | null) => void;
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
  onToggleExpand: (nodeKey: string) => void;
  onSelectNode: (selection: DirectorySelection) => void;
}

function SubfolderRow({
  folderId,
  node,
  depthLevel,
  expandedKeys,
  selectedNode,
  onToggleExpand,
  onSelectNode,
}: SubfolderRowProps) {
  const nodeKey = makeTreeNodeKey(folderId, node.path);
  const hasChildren = node.folders.length > 0;
  const isExpanded = expandedKeys.has(nodeKey);
  const isSelected =
    selectedNode?.folderId === folderId && selectedNode?.dirPath === node.path;

  return (
    <div className="sidebar-node-group">
      <div
        className={`sidebar-row ${isSelected ? 'active' : ''}`}
        style={{ paddingLeft: `${10 + depthLevel * 14}px` }}
      >
        <button
          type="button"
          className={`sidebar-chevron-btn ${hasChildren ? '' : 'invisible'}`}
          aria-label={isExpanded ? `收起 ${node.name}` : `展开 ${node.name}`}
          tabIndex={hasChildren ? 0 : -1}
          onClick={(e) => {
            e.stopPropagation();
            if (hasChildren) onToggleExpand(nodeKey);
          }}
        >
          {isExpanded ? '▾' : '▸'}
        </button>

        <button
          type="button"
          className="sidebar-label-btn"
          onClick={() => onSelectNode({ folderId, dirPath: node.path })}
          title={node.path}
        >
          <span className="sidebar-node-name">{node.name}</span>
          <span className="sidebar-node-count">{node.fileCount}</span>
        </button>
      </div>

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
              onToggleExpand={onToggleExpand}
              onSelectNode={onSelectNode}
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
  onToggleExpand,
  onExpandToDepth,
  onSelectNode,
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
              onClick={() => onSelectNode(null)}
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
                <div
                  className={`sidebar-row sidebar-root-row ${isRootSelected ? 'active' : ''}`}
                  style={{ paddingLeft: '8px' }}
                >
                  <button
                    type="button"
                    className={`sidebar-chevron-btn ${hasSubfolders ? '' : 'invisible'}`}
                    aria-label={
                      isExpanded ? `收起 ${tree.folderName}` : `展开 ${tree.folderName}`
                    }
                    tabIndex={hasSubfolders ? 0 : -1}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (hasSubfolders) onToggleExpand(tree.nodeKey);
                    }}
                  >
                    {isExpanded ? '▾' : '▸'}
                  </button>

                  <button
                    type="button"
                    className="sidebar-label-btn"
                    onClick={() =>
                      onSelectNode({ folderId: tree.folderId, dirPath: '' })
                    }
                    title={`${tree.folderName}（点击显示此文件夹全部文件）`}
                  >
                    <span className="sidebar-root-badge" aria-hidden="true">
                      根
                    </span>
                    <span className="sidebar-node-name">{tree.folderName}</span>
                    <span className="sidebar-node-count">{tree.fileCount}</span>
                  </button>
                </div>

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
                        onToggleExpand={onToggleExpand}
                        onSelectNode={onSelectNode}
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
