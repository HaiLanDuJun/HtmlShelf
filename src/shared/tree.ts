import type { IndexedHtmlItem, SortMode, StoredFolder } from './types';

export interface DirectoryTreeNode {
  /** Normalized folder path relative to root ("" for root, "a", "a/b", ...). */
  path: string;
  /** Segment display name ("" for root). */
  name: string;
  /** 0 for root, 1 for first-level folder, 2 for second-level, etc. */
  depth: number;
  folders: DirectoryTreeNode[];
  files: IndexedHtmlItem[];
  /** Total recursive file count contained within this node. */
  fileCount: number;
}

export function sortIndexedItems(
  items: IndexedHtmlItem[],
  sortMode: SortMode
): IndexedHtmlItem[] {
  const sorted = [...items];
  sorted.sort((a, b) => {
    if (sortMode === 'modified-desc') return b.lastModified - a.lastModified;
    if (sortMode === 'modified-asc') return a.lastModified - b.lastModified;
    return a.title.localeCompare(b.title, 'zh-CN');
  });
  return sorted;
}

interface MutableTreeNode {
  path: string;
  name: string;
  depth: number;
  folderMap: Map<string, MutableTreeNode>;
  files: IndexedHtmlItem[];
}

function finalizeNode(
  node: MutableTreeNode,
  sortMode: SortMode
): DirectoryTreeNode {
  const sortedFolders = Array.from(node.folderMap.values())
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
    .map((child) => finalizeNode(child, sortMode));

  const sortedFiles = sortIndexedItems(node.files, sortMode);
  const childCount = sortedFolders.reduce((sum, f) => sum + f.fileCount, 0);

  return {
    path: node.path,
    name: node.name,
    depth: node.depth,
    folders: sortedFolders,
    files: sortedFiles,
    fileCount: sortedFiles.length + childCount,
  };
}

/**
 * Build a directory tree from indexed items' relative paths.
 * Root-level files are attached directly to root.files.
 * Sorting is applied to files inside every folder node independently.
 */
export function buildDirectoryTree(
  items: IndexedHtmlItem[],
  sortMode: SortMode = 'modified-desc'
): DirectoryTreeNode {
  const root: MutableTreeNode = {
    path: '',
    name: '',
    depth: 0,
    folderMap: new Map(),
    files: [],
  };

  for (const item of items) {
    const segments = item.relativePath
      .replace(/\\/g, '/')
      .split('/')
      .filter(Boolean);

    if (segments.length <= 1) {
      root.files.push(item);
      continue;
    }

    let current = root;
    for (let i = 0; i < segments.length - 1; i++) {
      const seg = segments[i];
      let child = current.folderMap.get(seg);
      if (!child) {
        const nextPath = current.path ? `${current.path}/${seg}` : seg;
        child = {
          path: nextPath,
          name: seg,
          depth: i + 1,
          folderMap: new Map(),
          files: [],
        };
        current.folderMap.set(seg, child);
      }
      current = child;
    }

    current.files.push(item);
  }

  return finalizeNode(root, sortMode);
}

/**
 * Compute the set of folder paths that should be expanded when expanding
 * down to `maxDepth` levels (0 = collapse all, 1 = level 1, ..., Infinity = expand all).
 *
 * Note: expanding down to level N opens folders whose depth <= N so their
 * direct children (including folders at depth N+1 and files inside level N)
 * are visible;Wait — specifically:
 * - depth 0 ("全部收起"): no folders expanded -> only top-level folders (collapsed) & root files visible.
 * - depth 1 ("展开到第 1 层"): depth === 1 folders expanded -> level 1 folder contents & level 2 collapsed headers visible.
 * - depth 2 ("展开到第 2 层"): depth <= 2 folders expanded.
 * - depth 3 ("展开到第 3 层"): depth <= 3 folders expanded.
 * - Infinity ("全部展开"): all folders expanded.
 */
export function getExpandedPathsForDepth(
  root: DirectoryTreeNode,
  maxDepth: number
): Set<string> {
  const expanded = new Set<string>();
  if (maxDepth <= 0) return expanded;

  function visit(node: DirectoryTreeNode): void {
    for (const child of node.folders) {
      if (child.depth <= maxDepth) {
        expanded.add(child.path);
        visit(child);
      }
    }
  }

  visit(root);
  return expanded;
}

/**
 * Collect all folder paths in the tree (used to auto-expand all matched ancestor folders).
 */
export function collectAllFolderPaths(root: DirectoryTreeNode): Set<string> {
  return getExpandedPathsForDepth(root, Infinity);
}

/**
 * Flatten files in visual top-to-bottom tree order (direct files first, then child folders).
 */
export function flattenTreeFiles(root: DirectoryTreeNode): IndexedHtmlItem[] {
  const out: IndexedHtmlItem[] = [...root.files];
  for (const child of root.folders) {
    out.push(...flattenTreeFiles(child));
  }
  return out;
}

export interface AuthorizedFolderTree {
  folderId: string;
  folderName: string;
  nodeKey: string;
  root: DirectoryTreeNode;
  fileCount: number;
}

export interface DirectorySelection {
  folderId: string;
  /** Empty string "" represents the authorized folder root itself. */
  dirPath: string;
}

export function makeTreeNodeKey(folderId: string, dirPath: string): string {
  return `${folderId}::${dirPath}`;
}

export function getParentDirPath(relativePath: string): string {
  const segments = relativePath.replace(/\\/g, '/').split('/').filter(Boolean);
  if (segments.length <= 1) return '';
  return segments.slice(0, -1).join('/');
}

/**
 * Group indexed items by authorized folder and build a separate directory tree
 * under each authorized root folder.
 */
export function buildFolderGroupedTrees(
  folders: Pick<StoredFolder, 'id' | 'name'>[],
  items: IndexedHtmlItem[],
  sortMode: SortMode = 'modified-desc'
): AuthorizedFolderTree[] {
  const grouped = new Map<string, IndexedHtmlItem[]>();
  for (const folder of folders) {
    grouped.set(folder.id, []);
  }
  for (const item of items) {
    const bucket = grouped.get(item.folderId);
    if (bucket) {
      bucket.push(item);
    }
  }

  return folders.map((folder) => {
    const folderItems = grouped.get(folder.id) ?? [];
    const root = buildDirectoryTree(folderItems, sortMode);
    return {
      folderId: folder.id,
      folderName: folder.name,
      nodeKey: makeTreeNodeKey(folder.id, ''),
      root,
      fileCount: root.fileCount,
    };
  });
}

/**
 * Compute namespaced expanded node keys across authorized folder trees:
 * - 0: collapse all (including root folders)
 * - 1: expand authorized roots so level-1 subfolders are visible
 * - 2: expand down to level-1 subfolders (showing level-2 subfolders)
 * - 3: expand down to level-2 subfolders (showing level-3 subfolders)
 * - Infinity: expand all folders
 */
export function getGroupedExpandedKeysForDepth(
  trees: AuthorizedFolderTree[],
  maxDepth: number
): Set<string> {
  const expanded = new Set<string>();
  if (maxDepth <= 0) return expanded;

  for (const tree of trees) {
    expanded.add(tree.nodeKey);
    const subPaths = getExpandedPathsForDepth(tree.root, maxDepth - 1);
    for (const p of subPaths) {
      expanded.add(makeTreeNodeKey(tree.folderId, p));
    }
  }

  return expanded;
}

/**
 * Filter files for the right-hand pane given an active tree directory selection
 * and the "include subfolders" toggle.
 */
export function filterFilesByDirectory(
  items: IndexedHtmlItem[],
  selection: DirectorySelection | null,
  includeSubfolders: boolean,
  sortMode: SortMode = 'modified-desc'
): IndexedHtmlItem[] {
  if (!selection) {
    return sortIndexedItems(items, sortMode);
  }

  const inFolder = items.filter((item) => item.folderId === selection.folderId);
  if (!selection.dirPath) {
    return sortIndexedItems(inFolder, sortMode);
  }

  const targetDir = selection.dirPath;
  const matched = inFolder.filter((item) => {
    const parent = getParentDirPath(item.relativePath);
    if (includeSubfolders) {
      return parent === targetDir || parent.startsWith(`${targetDir}/`);
    }
    return parent === targetDir;
  });

  return sortIndexedItems(matched, sortMode);
}

/**
 * Search files within the active isolation scope ("all" or a specific folderId)
 * matching title or h1-h3 headingsText.
 */
export function searchItemsInScope(
  items: IndexedHtmlItem[],
  isolatedFolderId: string,
  query: string,
  sortMode: SortMode = 'modified-desc'
): IndexedHtmlItem[] {
  const q = query.trim().toLowerCase();
  const matched = items.filter((item) => {
    if (isolatedFolderId !== 'all' && item.folderId !== isolatedFolderId) {
      return false;
    }
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.headingsText.toLowerCase().includes(q)
    );
  });

  return sortIndexedItems(matched, sortMode);
}

export interface TreeNodeClickResult {
  selectedNode: DirectorySelection;
  expandedKeys: Set<string>;
  expandToggled: boolean;
}

/**
 * Whole-row click handler for the sidebar directory tree:
 * always selects the clicked folder (root or subfolder) and, when it has
 * child folders, toggles its expanded/collapsed state in `expandedKeys`.
 */
export function handleTreeRowClick(
  expandedKeys: Set<string>,
  selection: DirectorySelection,
  hasChildren: boolean
): TreeNodeClickResult {
  const nextExpanded = new Set(expandedKeys);
  if (!hasChildren) {
    return {
      selectedNode: selection,
      expandedKeys: nextExpanded,
      expandToggled: false,
    };
  }

  const key = makeTreeNodeKey(selection.folderId, selection.dirPath);
  if (nextExpanded.has(key)) {
    nextExpanded.delete(key);
  } else {
    nextExpanded.add(key);
  }

  return {
    selectedNode: selection,
    expandedKeys: nextExpanded,
    expandToggled: true,
  };
}
