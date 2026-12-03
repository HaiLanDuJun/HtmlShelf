import { describe, expect, it } from 'vitest';
import {
  buildDirectoryTree,
  buildFolderGroupedTrees,
  collectAllFolderPaths,
  filterFilesByDirectory,
  flattenTreeFiles,
  getExpandedPathsForDepth,
  getGroupedExpandedKeysForDepth,
  handleTreeRowClick,
  searchItemsInScope,
} from '../tree';
import type { IndexedHtmlItem } from '../types';

function makeItem(
  relativePath: string,
  overrides: Partial<IndexedHtmlItem> = {}
): IndexedHtmlItem {
  const parts = relativePath.split('/');
  const fileName = parts[parts.length - 1];
  return {
    id: `folder1::${relativePath}`,
    folderId: 'folder1',
    folderName: 'workspace',
    relativePath,
    fileName,
    title: overrides.title ?? fileName,
    firstH1: '',
    description: '',
    headingsText: '',
    size: 1024,
    lastModified: overrides.lastModified ?? 1000,
    ...overrides,
  };
}

describe('directory tree builder and expand helpers', () => {
  const sampleItems: IndexedHtmlItem[] = [
    makeItem('root-index.html', { title: 'Root Index', lastModified: 100 }),
    makeItem('docs/overview.html', { title: 'B Overview', lastModified: 200 }),
    makeItem('docs/alpha.html', { title: 'A Alpha', lastModified: 500 }),
    makeItem('docs/specs/v1/auth.html', { title: 'Auth Spec', lastModified: 300 }),
    makeItem('docs/specs/v1/storage.html', { title: 'Storage Spec', lastModified: 450 }),
    makeItem('docs/specs/api.html', { title: 'API Spec', lastModified: 350 }),
    // Same-prefix sibling folder to verify exact segment matching
    makeItem('docs-archive/2025/legacy.html', { title: 'Legacy Doc', lastModified: 50 }),
  ];

  it('builds nested hierarchy accurately with root files, 2/3-level nesting, and same-prefix folders', () => {
    const tree = buildDirectoryTree(sampleItems, 'modified-desc');

    expect(tree.depth).toBe(0);
    expect(tree.fileCount).toBe(7);
    expect(tree.files.map((f) => f.fileName)).toEqual(['root-index.html']);

    expect(tree.folders.map((f) => f.name)).toEqual(['docs', 'docs-archive']);

    const docs = tree.folders[0];
    expect(docs.path).toBe('docs');
    expect(docs.depth).toBe(1);
    expect(docs.fileCount).toBe(5);
    expect(docs.files.map((f) => f.fileName)).toEqual(['alpha.html', 'overview.html']);

    expect(docs.folders).toHaveLength(1);
    const specs = docs.folders[0];
    expect(specs.path).toBe('docs/specs');
    expect(specs.depth).toBe(2);
    expect(specs.fileCount).toBe(3);
    expect(specs.files.map((f) => f.fileName)).toEqual(['api.html']);

    const v1 = specs.folders[0];
    expect(v1.path).toBe('docs/specs/v1');
    expect(v1.depth).toBe(3);
    expect(v1.fileCount).toBe(2);
    expect(v1.files.map((f) => f.fileName)).toEqual(['storage.html', 'auth.html']);

    const docsArchive = tree.folders[1];
    expect(docsArchive.path).toBe('docs-archive');
    expect(docsArchive.depth).toBe(1);
    expect(docsArchive.fileCount).toBe(1);
    expect(docsArchive.folders[0].path).toBe('docs-archive/2025');
    expect(docsArchive.folders[0].depth).toBe(2);
    expect(docsArchive.folders[0].fileCount).toBe(1);
  });

  it('sorts files inside each folder independently according to sortMode', () => {
    const treeByTitle = buildDirectoryTree(sampleItems, 'title-asc');
    const docsByTitle = treeByTitle.folders[0];
    expect(docsByTitle.files.map((f) => f.title)).toEqual(['A Alpha', 'B Overview']);
    expect(docsByTitle.folders[0].folders[0].files.map((f) => f.title)).toEqual([
      'Auth Spec',
      'Storage Spec',
    ]);

    const treeByOldest = buildDirectoryTree(sampleItems, 'modified-asc');
    const docsByOldest = treeByOldest.folders[0];
    expect(docsByOldest.files.map((f) => f.fileName)).toEqual([
      'overview.html',
      'alpha.html',
    ]);
  });

  it('computes expanded folder paths for depth presets 0, 1, 2, 3, and Infinity', () => {
    const tree = buildDirectoryTree(sampleItems, 'modified-desc');

    expect(Array.from(getExpandedPathsForDepth(tree, 0))).toEqual([]);

    expect(Array.from(getExpandedPathsForDepth(tree, 1)).sort()).toEqual([
      'docs',
      'docs-archive',
    ]);

    expect(Array.from(getExpandedPathsForDepth(tree, 2)).sort()).toEqual([
      'docs',
      'docs-archive',
      'docs-archive/2025',
      'docs/specs',
    ]);

    expect(Array.from(getExpandedPathsForDepth(tree, 3)).sort()).toEqual([
      'docs',
      'docs-archive',
      'docs-archive/2025',
      'docs/specs',
      'docs/specs/v1',
    ]);

    expect(Array.from(getExpandedPathsForDepth(tree, Infinity)).sort()).toEqual([
      'docs',
      'docs-archive',
      'docs-archive/2025',
      'docs/specs',
      'docs/specs/v1',
    ]);
  });

  it('auto-expands all ancestor folders for a filtered search subset', () => {
    const filtered = sampleItems.filter((item) =>
      item.relativePath.includes('auth.html')
    );
    const filteredTree = buildDirectoryTree(filtered, 'modified-desc');

    expect(Array.from(collectAllFolderPaths(filteredTree)).sort()).toEqual([
      'docs',
      'docs/specs',
      'docs/specs/v1',
    ]);
  });

  it('flattens tree files in visual top-to-bottom traversal order', () => {
    const tree = buildDirectoryTree(sampleItems, 'modified-desc');
    const flattened = flattenTreeFiles(tree);

    expect(flattened.map((f) => f.relativePath)).toEqual([
      'root-index.html',
      'docs/alpha.html',
      'docs/overview.html',
      'docs/specs/api.html',
      'docs/specs/v1/storage.html',
      'docs/specs/v1/auth.html',
      'docs-archive/2025/legacy.html',
    ]);
  });
});

describe('folder-grouped tree, directory filter, and isolation search', () => {
  const folders = [
    { id: 'f1', name: 'ProjectAlpha' },
    { id: 'f2', name: 'ProjectBeta' },
    { id: 'f3', name: 'EmptyRootOnly' },
  ];

  const multiFolderItems: IndexedHtmlItem[] = [
    makeItem('index.html', {
      id: 'f1::index.html',
      folderId: 'f1',
      folderName: 'ProjectAlpha',
      title: 'Alpha Home',
      headingsText: 'Overview Architecture',
      lastModified: 100,
    }),
    makeItem('docs/guide.html', {
      id: 'f1::docs/guide.html',
      folderId: 'f1',
      folderName: 'ProjectAlpha',
      title: 'Alpha Guide',
      headingsText: 'Setup Auth',
      lastModified: 300,
    }),
    makeItem('docs/specs/v1/api.html', {
      id: 'f1::docs/specs/v1/api.html',
      folderId: 'f1',
      folderName: 'ProjectAlpha',
      title: 'Alpha API Spec',
      headingsText: 'Endpoints Tokens',
      lastModified: 400,
    }),
    makeItem('docs-archive/old.html', {
      id: 'f1::docs-archive/old.html',
      folderId: 'f1',
      folderName: 'ProjectAlpha',
      title: 'Old Doc',
      headingsText: 'Legacy',
      lastModified: 50,
    }),
    // Second folder also has a "docs/" folder to verify namespace isolation
    makeItem('docs/report.html', {
      id: 'f2::docs/report.html',
      folderId: 'f2',
      folderName: 'ProjectBeta',
      title: 'Beta Quarterly Report',
      headingsText: 'Revenue Auth Metrics',
      lastModified: 500,
    }),
    makeItem('standalone.html', {
      id: 'f3::standalone.html',
      folderId: 'f3',
      folderName: 'EmptyRootOnly',
      title: 'Standalone Note',
      headingsText: 'Memo',
      lastModified: 200,
    }),
  ];

  it('groups items by authorized folder with isolated tree keys and depth expansion', () => {
    const grouped = buildFolderGroupedTrees(folders, multiFolderItems, 'modified-desc');

    expect(grouped).toHaveLength(3);
    expect(grouped.map((g) => [g.folderName, g.fileCount])).toEqual([
      ['ProjectAlpha', 4],
      ['ProjectBeta', 1],
      ['EmptyRootOnly', 1],
    ]);

    expect(grouped[0].nodeKey).toBe('f1::');
    expect(grouped[0].root.files.map((f) => f.fileName)).toEqual(['index.html']);
    expect(grouped[0].root.folders.map((f) => f.name)).toEqual([
      'docs',
      'docs-archive',
    ]);
    expect(grouped[1].root.folders.map((f) => f.name)).toEqual(['docs']);
    expect(grouped[2].root.folders).toEqual([]);

    // Depth 0: collapse all
    expect(Array.from(getGroupedExpandedKeysForDepth(grouped, 0))).toEqual([]);

    // Depth 1: expand authorized roots so level-1 subfolders appear
    expect(Array.from(getGroupedExpandedKeysForDepth(grouped, 1)).sort()).toEqual([
      'f1::',
      'f2::',
      'f3::',
    ]);

    // Depth 2: expand roots + level-1 subfolders (docs, docs-archive)
    expect(Array.from(getGroupedExpandedKeysForDepth(grouped, 2)).sort()).toEqual([
      'f1::',
      'f1::docs',
      'f1::docs-archive',
      'f2::',
      'f2::docs',
      'f3::',
    ]);

    // Depth 3: expand down to level-2 subfolders (docs/specs)
    expect(Array.from(getGroupedExpandedKeysForDepth(grouped, 3)).sort()).toEqual([
      'f1::',
      'f1::docs',
      'f1::docs-archive',
      'f1::docs/specs',
      'f2::',
      'f2::docs',
      'f3::',
    ]);
  });

  it('filters files by selected directory and respects includeSubfolders toggle', () => {
    // Null selection -> all files sorted
    const all = filterFilesByDirectory(multiFolderItems, null, false, 'modified-desc');
    expect(all).toHaveLength(6);

    // Root selection (dirPath: "") -> all files in that authorized folder regardless of includeSubfolders
    const rootAll = filterFilesByDirectory(
      multiFolderItems,
      { folderId: 'f1', dirPath: '' },
      false,
      'title-asc'
    );
    expect(rootAll.map((f) => f.relativePath)).toEqual([
      'docs/specs/v1/api.html',
      'docs/guide.html',
      'index.html',
      'docs-archive/old.html',
    ]);

    // Subfolder with includeSubfolders = true (excludes same-prefix docs-archive)
    const docsRecursive = filterFilesByDirectory(
      multiFolderItems,
      { folderId: 'f1', dirPath: 'docs' },
      true,
      'modified-desc'
    );
    expect(docsRecursive.map((f) => f.relativePath)).toEqual([
      'docs/specs/v1/api.html',
      'docs/guide.html',
    ]);

    // Subfolder with includeSubfolders = false -> direct files only
    const docsDirectOnly = filterFilesByDirectory(
      multiFolderItems,
      { folderId: 'f1', dirPath: 'docs' },
      false,
      'modified-desc'
    );
    expect(docsDirectOnly.map((f) => f.relativePath)).toEqual(['docs/guide.html']);
  });

  it('searches strictly within active isolation scope', () => {
    // Scope: all folders -> matches "Auth" in both f1 and f2
    const allHits = searchItemsInScope(multiFolderItems, 'all', 'auth', 'modified-desc');
    expect(allHits.map((f) => f.id)).toEqual([
      'f2::docs/report.html',
      'f1::docs/guide.html',
    ]);

    // Scope: isolated to f1 -> excludes f2 hit
    const f1Hits = searchItemsInScope(multiFolderItems, 'f1', 'auth', 'modified-desc');
    expect(f1Hits.map((f) => f.id)).toEqual(['f1::docs/guide.html']);

    // Scope: isolated to f2 with title query
    const f2Hits = searchItemsInScope(
      multiFolderItems,
      'f2',
      'quarterly',
      'modified-desc'
    );
    expect(f2Hits.map((f) => f.id)).toEqual(['f2::docs/report.html']);
  });

  it('selects folder and toggles expand/collapse on whole-row click', () => {
    const initialExpanded = new Set<string>(['f1::']);

    // 1. Click collapsed subfolder with children -> selects & expands
    const step1 = handleTreeRowClick(
      initialExpanded,
      { folderId: 'f1', dirPath: 'docs' },
      true
    );
    expect(step1.selectedNode).toEqual({ folderId: 'f1', dirPath: 'docs' });
    expect(step1.expandToggled).toBe(true);
    expect(step1.expandedKeys.has('f1::docs')).toBe(true);

    // 2. Click same expanded subfolder again -> collapses while keeping selection
    const step2 = handleTreeRowClick(
      step1.expandedKeys,
      { folderId: 'f1', dirPath: 'docs' },
      true
    );
    expect(step2.selectedNode).toEqual({ folderId: 'f1', dirPath: 'docs' });
    expect(step2.expandToggled).toBe(true);
    expect(step2.expandedKeys.has('f1::docs')).toBe(false);

    // 3. Click authorized root node with children -> selects root & toggles expansion
    const step3 = handleTreeRowClick(
      step2.expandedKeys,
      { folderId: 'f1', dirPath: '' },
      true
    );
    expect(step3.selectedNode).toEqual({ folderId: 'f1', dirPath: '' });
    expect(step3.expandToggled).toBe(true);
    expect(step3.expandedKeys.has('f1::')).toBe(false);

    // 4. Click leaf folder without children -> selects without toggling expansion
    const step4 = handleTreeRowClick(
      step3.expandedKeys,
      { folderId: 'f1', dirPath: 'docs/specs/v1' },
      false
    );
    expect(step4.selectedNode).toEqual({ folderId: 'f1', dirPath: 'docs/specs/v1' });
    expect(step4.expandToggled).toBe(false);
    expect(Array.from(step4.expandedKeys)).toEqual(Array.from(step3.expandedKeys));
  });
});
