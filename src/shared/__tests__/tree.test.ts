import { describe, expect, it } from 'vitest';
import {
  buildDirectoryTree,
  collectAllFolderPaths,
  flattenTreeFiles,
  getExpandedPathsForDepth,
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
