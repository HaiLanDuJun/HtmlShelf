import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDateTime } from '../shared/format';
import {
  getIndexedItems,
  getLastIndexedAt,
  getStoredFolders,
  saveIndexedItems,
  saveLastIndexedAt,
  saveStoredFolders,
} from '../shared/idb';
import {
  checkFolderPermission,
  indexFolder,
  openIndexedFile,
  requestFolderPermission,
} from '../shared/indexer';
import {
  getRecentItems,
  getSettings,
  saveSettings,
  STORAGE_KEYS,
} from '../shared/storage';
import {
  DEFAULT_SETTINGS,
  type IndexedHtmlItem,
  type LibraryViewMode,
  type RecentItem,
  type Settings,
  type SortMode,
  type StoredFolder,
} from '../shared/types';
import {
  buildDirectoryTree,
  collectAllFolderPaths,
  flattenTreeFiles,
  getExpandedPathsForDepth,
  sortIndexedItems,
} from '../shared/tree';
import { EmptyState } from './components/EmptyState';
import { FileCard } from './components/FileCard';
import { FolderBar, type FolderStatusItem } from './components/FolderBar';
import { PreviewModal } from './components/PreviewModal';
import { RecentStrip } from './components/RecentStrip';
import { SettingsDrawer } from './components/SettingsDrawer';
import { TreeView, type ExpandPreset } from './components/TreeView';

export default function App() {
  const [folders, setFolders] = useState<StoredFolder[]>([]);
  const [permissions, setPermissions] = useState<Record<string, PermissionState>>({});
  const [items, setItems] = useState<IndexedHtmlItem[]>([]);
  const [lastIndexedAt, setLastIndexedAt] = useState<number | null>(null);
  const [recentItems, setRecentItems] = useState<RecentItem[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('modified-desc');
  const [selectedFolderId, setSelectedFolderId] = useState<string>('all');
  const [showSettings, setShowSettings] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const [expandPreset, setExpandPreset] = useState<ExpandPreset>('all');
  const [userExpandedPaths, setUserExpandedPaths] = useState<Set<string>>(() => new Set());
  const [searchToggledPaths, setSearchToggledPaths] = useState<Set<string>>(() => new Set());
  const [previewItemId, setPreviewItemId] = useState<string | null>(null);

  const refreshPermissions = useCallback(async (targetFolders: StoredFolder[]) => {
    const map: Record<string, PermissionState> = {};
    for (const folder of targetFolders) {
      try {
        map[folder.id] = await checkFolderPermission(folder.handle);
      } catch {
        map[folder.id] = 'prompt';
      }
    }
    setPermissions(map);
    return map;
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [storedFolders, storedItems, indexedAt, recent, loadedSettings] =
          await Promise.all([
            getStoredFolders(),
            getIndexedItems(),
            getLastIndexedAt(),
            getRecentItems(),
            getSettings(),
          ]);
        if (cancelled) return;
        setFolders(storedFolders);
        setItems(storedItems);
        setLastIndexedAt(indexedAt);
        setRecentItems(recent);
        setSettings(loadedSettings);
        await refreshPermissions(storedFolders);
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(err instanceof Error ? err.message : '加载本地索引失败');
        }
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }
    void init();

    if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
      const listener = (
        changes: Record<string, chrome.storage.StorageChange>,
        areaName: string
      ) => {
        if (areaName !== 'local') return;
        if (changes[STORAGE_KEYS.RECENT]?.newValue) {
          setRecentItems(changes[STORAGE_KEYS.RECENT].newValue as RecentItem[]);
        }
        if (changes[STORAGE_KEYS.SETTINGS]?.newValue) {
          setSettings(changes[STORAGE_KEYS.SETTINGS].newValue as Settings);
        }
      };
      chrome.storage.onChanged.addListener(listener);
      return () => {
        cancelled = true;
        chrome.storage.onChanged.removeListener(listener);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [refreshPermissions]);

  const runIndexForFolders = useCallback(
    async (targetFolders: StoredFolder[], previousItems: IndexedHtmlItem[]) => {
      setIndexing(true);
      setErrorMessage(null);
      try {
        const permMap = await refreshPermissions(targetFolders);
        const nextItems: IndexedHtmlItem[] = [];
        const expiredNames: string[] = [];

        for (const folder of targetFolders) {
          if (permMap[folder.id] === 'granted') {
            const folderItems = await indexFolder(folder);
            nextItems.push(...folderItems);
          } else {
            expiredNames.push(folder.name);
            // Retain previously indexed metadata for un-reauthorized folders until user re-authorizes or removes
            nextItems.push(...previousItems.filter((item) => item.folderId === folder.id));
          }
        }

        const now = Date.now();
        await saveIndexedItems(nextItems);
        await saveLastIndexedAt(now);
        setItems(nextItems);
        setLastIndexedAt(now);

        if (expiredNames.length > 0) {
          setErrorMessage(
            `以下文件夹权限已失效，请点击对应卡片上的“重新授权”：${expiredNames.join('、')}`
          );
        }
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : '索引文件夹时发生错误');
      } finally {
        setIndexing(false);
      }
    },
    [refreshPermissions]
  );

  const handleAddFolder = async () => {
    setErrorMessage(null);
    if (typeof window.showDirectoryPicker !== 'function') {
      setErrorMessage('当前浏览器不支持 File System Access API（showDirectoryPicker）。');
      return;
    }

    try {
      const handle = await window.showDirectoryPicker({ mode: 'read' });

      // Check duplicate folder handle
      for (const existing of folders) {
        try {
          if (await existing.handle.isSameEntry(handle)) {
            setErrorMessage(`文件夹「${existing.name}」已在库中，将为您重新索引。`);
            await runIndexForFolders(folders, items);
            return;
          }
        } catch {
          // Ignore comparison errors on stale handles
        }
      }

      const newFolder: StoredFolder = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: handle.name,
        handle,
        addedAt: Date.now(),
      };

      const nextFolders = [...folders, newFolder];
      await saveStoredFolders(nextFolders);
      setFolders(nextFolders);
      await runIndexForFolders(nextFolders, items);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return; // User cancelled directory picker
      }
      setErrorMessage(err instanceof Error ? err.message : '添加文件夹失败');
    }
  };

  const handleReauthorizeFolder = async (folderId: string) => {
    setErrorMessage(null);
    const folder = folders.find((f) => f.id === folderId);
    if (!folder) return;

    try {
      const state = await requestFolderPermission(folder.handle);
      setPermissions((prev) => ({ ...prev, [folderId]: state }));
      if (state !== 'granted') {
        setErrorMessage(
          `未能获取文件夹「${folder.name}」的读取权限（当前状态：${state}）。请在浏览器弹窗中允许查看文件。`
        );
        return;
      }
      await runIndexForFolders(folders, items);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `重新授权「${folder.name}」失败：${err.message}`
          : `重新授权「${folder.name}」失败，请确认该目录仍然存在。`
      );
    }
  };

  const handleRemoveFolder = async (folderId: string) => {
    setErrorMessage(null);
    const nextFolders = folders.filter((f) => f.id !== folderId);
    const nextItems = items.filter((item) => item.folderId !== folderId);
    await saveStoredFolders(nextFolders);
    await saveIndexedItems(nextItems);
    setFolders(nextFolders);
    setItems(nextItems);
    if (selectedFolderId === folderId) {
      setSelectedFolderId('all');
    }
  };

  const handleReindexAll = async () => {
    if (folders.length === 0) return;
    await runIndexForFolders(folders, items);
  };

  const handleOpenInNewTab = async (item: IndexedHtmlItem) => {
    setErrorMessage(null);
    const folder = folders.find((f) => f.id === item.folderId);
    if (!folder) {
      setErrorMessage(`找不到所属文件夹「${item.folderName}」，请重新添加该文件夹。`);
      return;
    }

    try {
      await openIndexedFile(folder.handle, item.relativePath);
      await refreshPermissions(folders);
    } catch (err) {
      await refreshPermissions(folders);
      setErrorMessage(err instanceof Error ? err.message : '打开文件失败');
    }
  };

  const handleOpenFile = (item: IndexedHtmlItem) => {
    if (settings.fileClickBehavior === 'new-tab') {
      void handleOpenInNewTab(item);
      return;
    }
    setErrorMessage(null);
    setPreviewItemId(item.id);
  };

  const handleRefreshCurrentPermissions = useCallback(() => {
    void refreshPermissions(folders);
  }, [folders, refreshPermissions]);

  const handleOpenRecentUrl = async (url: string) => {
    setErrorMessage(null);
    try {
      if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
        await chrome.tabs.create({ url });
      } else {
        window.open(url, '_blank', 'noopener');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '无法打开最近访问链接');
    }
  };

  const handleUpdateSettings = async (partial: Partial<Settings>) => {
    const next = await saveSettings(partial);
    setSettings(next);
  };

  const folderStatuses: FolderStatusItem[] = useMemo(() => {
    return folders.map((folder) => ({
      folder,
      permission: permissions[folder.id] ?? 'prompt',
      fileCount: items.filter((item) => item.folderId === folder.id).length,
    }));
  }, [folders, permissions, items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (selectedFolderId !== 'all' && item.folderId !== selectedFolderId) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.headingsText.toLowerCase().includes(q)
      );
    });

    return sortIndexedItems(list, sortMode);
  }, [items, searchQuery, sortMode, selectedFolderId]);

  const isSearching = searchQuery.trim().length > 0;

  const directoryTree = useMemo(() => {
    return buildDirectoryTree(filteredItems, sortMode);
  }, [filteredItems, sortMode]);

  const navigableItems = useMemo(() => {
    return settings.libraryViewMode === 'tree'
      ? flattenTreeFiles(directoryTree)
      : filteredItems;
  }, [settings.libraryViewMode, directoryTree, filteredItems]);

  const previewIndex = useMemo(() => {
    if (!previewItemId) return -1;
    return navigableItems.findIndex((item) => item.id === previewItemId);
  }, [navigableItems, previewItemId]);

  const handleClosePreview = useCallback(() => {
    setPreviewItemId(null);
  }, []);

  const handleNavigatePreview = useCallback(
    (nextIndex: number) => {
      const target = navigableItems[nextIndex];
      if (target) {
        setPreviewItemId(target.id);
      }
    },
    [navigableItems]
  );

  // Keep userExpandedPaths synced with preset when not customized and not searching
  useEffect(() => {
    if (isSearching || expandPreset === 'custom') return;
    const depth = expandPreset === 'all' ? Infinity : expandPreset;
    setUserExpandedPaths(getExpandedPathsForDepth(directoryTree, depth));
  }, [directoryTree, expandPreset, isSearching]);

  // Reset per-search manual toggles whenever the search query changes
  useEffect(() => {
    setSearchToggledPaths(new Set());
  }, [searchQuery]);

  const effectiveExpandedPaths = useMemo(() => {
    if (isSearching) {
      const autoExpanded = collectAllFolderPaths(directoryTree);
      if (searchToggledPaths.size === 0) return autoExpanded;
      const next = new Set(autoExpanded);
      for (const p of searchToggledPaths) {
        if (next.has(p)) next.delete(p);
        else next.add(p);
      }
      return next;
    }
    return userExpandedPaths;
  }, [isSearching, directoryTree, searchToggledPaths, userExpandedPaths]);

  const handleToggleFolderNode = (path: string) => {
    if (isSearching) {
      setSearchToggledPaths((prev) => {
        const next = new Set(prev);
        if (next.has(path)) next.delete(path);
        else next.add(path);
        return next;
      });
      return;
    }

    setExpandPreset('custom');
    setUserExpandedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const handleExpandToDepth = (depth: 0 | 1 | 2 | 3 | 'all') => {
    setExpandPreset(depth);
    const maxDepth = depth === 'all' ? Infinity : depth;
    setUserExpandedPaths(getExpandedPathsForDepth(directoryTree, maxDepth));
  };

  const handleSwitchViewMode = (mode: LibraryViewMode) => {
    if (settings.libraryViewMode === mode) return;
    void handleUpdateSettings({ libraryViewMode: mode });
  };

  return (
    <div className="lib-shell">
      <header className="lib-header">
        <div className="lib-brand">
          <div className="lib-logo">H</div>
          <div>
            <h1>HtmlShelf</h1>
            <p className="lib-subtitle">AI 生成 HTML 产物本地管理器（仅存元数据，不上传任何内容）</p>
          </div>
        </div>

        <div className="lib-header-actions">
          {lastIndexedAt && (
            <span className="lib-last-indexed">
              上次索引：{formatDateTime(lastIndexedAt)}
            </span>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleAddFolder}
            disabled={indexing}
          >
            + 添加文件夹
          </button>
          <button
            type="button"
            className="btn"
            onClick={handleReindexAll}
            disabled={indexing || folders.length === 0}
          >
            {indexing ? '索引中…' : '重新索引'}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setShowSettings((prev) => !prev)}
          >
            {showSettings ? '隐藏设置' : '设置'}
          </button>
        </div>
      </header>

      {errorMessage && (
        <div className="banner-error" role="alert">
          <span>{errorMessage}</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setErrorMessage(null)}
          >
            关闭
          </button>
        </div>
      )}

      {showSettings && (
        <SettingsDrawer
          settings={settings}
          onUpdate={handleUpdateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      <RecentStrip items={recentItems} onOpenUrl={handleOpenRecentUrl} />

      <FolderBar
        folders={folderStatuses}
        onReauthorize={handleReauthorizeFolder}
        onRemove={handleRemoveFolder}
      />

      {loaded && folders.length === 0 ? (
        <EmptyState onAddFolder={handleAddFolder} />
      ) : (
        <>
          <div className="toolbar">
            <div className="search-box">
              <input
                type="search"
                className="search-input"
                placeholder="按标题或 h1–h3 章节索引实时过滤…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="搜索 HTML 标题与章节"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-clear"
                  aria-label="清空搜索"
                  onClick={() => setSearchQuery('')}
                >
                  ×
                </button>
              )}
            </div>

            {folders.length > 1 && (
              <select
                className="toolbar-select"
                value={selectedFolderId}
                onChange={(e) => setSelectedFolderId(e.target.value)}
                aria-label="按文件夹筛选"
              >
                <option value="all">全部文件夹</option>
                {folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </select>
            )}

            <select
              className="toolbar-select"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="排序方式"
            >
              <option value="modified-desc">修改时间：最新优先</option>
              <option value="modified-asc">修改时间：最早优先</option>
              <option value="title-asc">按标题 A–Z</option>
            </select>

            <div className="view-switch" role="group" aria-label="视图模式">
              <button
                type="button"
                className={`view-switch-btn ${
                  settings.libraryViewMode === 'flat' ? 'active' : ''
                }`}
                onClick={() => handleSwitchViewMode('flat')}
              >
                平铺
              </button>
              <button
                type="button"
                className={`view-switch-btn ${
                  settings.libraryViewMode === 'tree' ? 'active' : ''
                }`}
                onClick={() => handleSwitchViewMode('tree')}
              >
                层级
              </button>
            </div>

            <span className="toolbar-count">
              共 {filteredItems.length} 个文件
              {items.length !== filteredItems.length ? `（总计 ${items.length}）` : ''}
            </span>
          </div>

          {filteredItems.length === 0 ? (
            <div className="filtered-empty">
              {items.length === 0
                ? '已授权目录内暂未发现 .html / .htm 文件（或权限失效待重新授权）。'
                : '没有匹配当前搜索关键词的 HTML 文件，试试其他标题词。'}
            </div>
          ) : settings.libraryViewMode === 'tree' ? (
            <TreeView
              tree={directoryTree}
              expandedPaths={effectiveExpandedPaths}
              activePreset={expandPreset}
              isSearching={isSearching}
              showFolderTag={folders.length > 1}
              onToggleFolder={handleToggleFolderNode}
              onExpandToDepth={handleExpandToDepth}
              onOpenFile={handleOpenFile}
            />
          ) : (
            <div className="card-grid">
              {filteredItems.map((item) => (
                <FileCard key={item.id} item={item} onOpen={handleOpenFile} />
              ))}
            </div>
          )}
        </>
      )}
      {previewIndex >= 0 && (
        <PreviewModal
          items={navigableItems}
          currentIndex={previewIndex}
          folders={folders}
          onNavigate={handleNavigatePreview}
          onOpenInNewTab={(item) => void handleOpenInNewTab(item)}
          onClose={handleClosePreview}
          onPermissionChange={handleRefreshCurrentPermissions}
        />
      )}
    </div>
  );
}
