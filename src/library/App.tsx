import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDateTime, formatFileSize } from '../shared/format';
import { createTranslator, detectBrowserLanguage } from '../shared/i18n';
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
import { LanguageSwitch } from '../shared/LanguageSwitch';
import {
  getRecentItems,
  getSettings,
  saveSettings,
  STORAGE_KEYS,
} from '../shared/storage';
import {
  buildFolderGroupedTrees,
  filterFilesByDirectory,
  getGroupedExpandedKeysForDepth,
  handleTreeRowClick,
  searchItemsInScope,
  type DirectorySelection,
} from '../shared/tree';
import {
  DEFAULT_SETTINGS,
  type IndexedHtmlItem,
  type RecentItem,
  type Settings,
  type SortMode,
  type StoredFolder,
} from '../shared/types';
import { EmptyState } from './components/EmptyState';
import { FileCard } from './components/FileCard';
import { FolderBar, type FolderStatusItem } from './components/FolderBar';
import { IsolationTabs } from './components/IsolationTabs';
import { PreviewModal } from './components/PreviewModal';
import { RecentStrip } from './components/RecentStrip';
import { SettingsDrawer } from './components/SettingsDrawer';
import { SidebarTree, type ExpandPreset } from './components/SidebarTree';

const GITHUB_REPO_URL = 'https://github.com/HaiLanDuJun/HtmlShelf';

export default function App() {
  const [folders, setFolders] = useState<StoredFolder[]>([]);
  const [permissions, setPermissions] = useState<Record<string, PermissionState>>({});
  const [items, setItems] = useState<IndexedHtmlItem[]>([]);
  const [lastIndexedAt, setLastIndexedAt] = useState<number | null>(null);
  const [recentItems, setRecentItems] = useState<RecentItem[]>([]);
  const [settings, setSettings] = useState<Settings>(() => ({
    ...DEFAULT_SETTINGS,
    language: detectBrowserLanguage(),
  }));

  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('modified-desc');
  const [selectedNode, setSelectedNode] = useState<DirectorySelection | null>(null);
  const [includeSubfolders, setIncludeSubfolders] = useState(true);
  const [expandPreset, setExpandPreset] = useState<ExpandPreset>('all');
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());

  const [showSettings, setShowSettings] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [previewItemId, setPreviewItemId] = useState<string | null>(null);

  const lang = settings.language;
  const tr = useMemo(() => createTranslator(lang), [lang]);

  useEffect(() => {
    document.title = tr('library.pageTitle');
    document.documentElement.lang = lang;
  }, [lang, tr]);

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

        let effectiveSettings = loadedSettings;
        if (
          loadedSettings.isolatedFolderId !== 'all' &&
          !storedFolders.some((f) => f.id === loadedSettings.isolatedFolderId)
        ) {
          effectiveSettings = await saveSettings({ isolatedFolderId: 'all' });
        }

        setFolders(storedFolders);
        setItems(storedItems);
        setLastIndexedAt(indexedAt);
        setRecentItems(recent);
        setSettings(effectiveSettings);
        await refreshPermissions(storedFolders);
      } catch (err) {
        if (!cancelled) {
          const fallbackLang = detectBrowserLanguage();
          setErrorMessage(
            err instanceof Error
              ? err.message
              : createTranslator(fallbackLang)('error.loadIndexFailed')
          );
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
          const updated = changes[STORAGE_KEYS.SETTINGS].newValue as Partial<Settings>;
          setSettings((prev) => ({ ...prev, ...updated }));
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
            const folderItems = await indexFolder(folder, lang);
            nextItems.push(...folderItems);
          } else {
            expiredNames.push(folder.name);
            nextItems.push(...previousItems.filter((item) => item.folderId === folder.id));
          }
        }

        const now = Date.now();
        await saveIndexedItems(nextItems);
        await saveLastIndexedAt(now);
        setItems(nextItems);
        setLastIndexedAt(now);

        if (expiredNames.length > 0) {
          const sep = lang === 'zh-CN' ? '、' : ', ';
          setErrorMessage(
            tr('error.expiredFolders', { names: expiredNames.join(sep) })
          );
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : tr('error.indexFoldersError')
        );
      } finally {
        setIndexing(false);
      }
    },
    [refreshPermissions, lang, tr]
  );

  const handleUpdateSettings = useCallback(async (partial: Partial<Settings>) => {
    const next = await saveSettings(partial);
    setSettings(next);
  }, []);

  const handleAddFolder = async () => {
    setErrorMessage(null);
    if (typeof window.showDirectoryPicker !== 'function') {
      setErrorMessage(tr('error.pickerUnsupported'));
      return;
    }

    try {
      const handle = await window.showDirectoryPicker({ mode: 'read' });

      for (const existing of folders) {
        try {
          if (await existing.handle.isSameEntry(handle)) {
            setErrorMessage(tr('error.folderAlreadyAdded', { name: existing.name }));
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
        return;
      }
      setErrorMessage(err instanceof Error ? err.message : tr('error.addFolderFailed'));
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
        setErrorMessage(tr('error.reauthDenied', { name: folder.name, state }));
        return;
      }
      await runIndexForFolders(folders, items);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? tr('error.reauthFailed', { name: folder.name, message: err.message })
          : tr('error.reauthMissing', { name: folder.name })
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

    if (selectedNode?.folderId === folderId) {
      setSelectedNode(null);
    }
    if (settings.isolatedFolderId === folderId) {
      await handleUpdateSettings({ isolatedFolderId: 'all' });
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
      setErrorMessage(tr('error.folderNotFound', { name: item.folderName }));
      return;
    }

    try {
      await openIndexedFile(folder.handle, item.relativePath, lang);
      await refreshPermissions(folders);
    } catch (err) {
      await refreshPermissions(folders);
      setErrorMessage(err instanceof Error ? err.message : tr('error.openFileFailed'));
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
      setErrorMessage(err instanceof Error ? err.message : tr('error.openRecentFailed'));
    }
  };

  const isolatedFolderId = useMemo(() => {
    if (settings.isolatedFolderId === 'all') return 'all';
    return folders.some((f) => f.id === settings.isolatedFolderId)
      ? settings.isolatedFolderId
      : 'all';
  }, [settings.isolatedFolderId, folders]);

  const activeIsolatedFolder = useMemo(
    () => folders.find((f) => f.id === isolatedFolderId) ?? null,
    [folders, isolatedFolderId]
  );

  const folderStatuses: FolderStatusItem[] = useMemo(() => {
    return folders.map((folder) => ({
      folder,
      permission: permissions[folder.id] ?? 'prompt',
      fileCount: items.filter((item) => item.folderId === folder.id).length,
    }));
  }, [folders, permissions, items]);

  const visibleFolders = useMemo(() => {
    if (isolatedFolderId === 'all') return folders;
    return folders.filter((f) => f.id === isolatedFolderId);
  }, [folders, isolatedFolderId]);

  const scopedItems = useMemo(() => {
    if (isolatedFolderId === 'all') return items;
    return items.filter((item) => item.folderId === isolatedFolderId);
  }, [items, isolatedFolderId]);

  const folderTrees = useMemo(() => {
    return buildFolderGroupedTrees(visibleFolders, scopedItems, sortMode);
  }, [visibleFolders, scopedItems, sortMode]);

  useEffect(() => {
    if (expandPreset === 'custom') return;
    const depth = expandPreset === 'all' ? Infinity : expandPreset;
    setExpandedKeys(getGroupedExpandedKeysForDepth(folderTrees, depth));
  }, [folderTrees, expandPreset]);

  const handleSelectIsolation = (folderId: string) => {
    setSelectedNode(null);
    void handleUpdateSettings({ isolatedFolderId: folderId });
  };

  const handleSidebarRowClick = (
    selection: DirectorySelection,
    hasChildren: boolean
  ) => {
    const result = handleTreeRowClick(expandedKeys, selection, hasChildren);
    setSelectedNode(result.selectedNode);
    if (result.expandToggled) {
      setExpandPreset('custom');
      setExpandedKeys(result.expandedKeys);
    }
  };

  const handleExpandToDepth = (depth: 0 | 1 | 2 | 3 | 'all') => {
    setExpandPreset(depth);
    const maxDepth = depth === 'all' ? Infinity : depth;
    setExpandedKeys(getGroupedExpandedKeysForDepth(folderTrees, maxDepth));
  };

  const isSearching = searchQuery.trim().length > 0;

  const displayedItems = useMemo(() => {
    if (isSearching) {
      return searchItemsInScope(items, isolatedFolderId, searchQuery, sortMode);
    }
    return filterFilesByDirectory(
      scopedItems,
      selectedNode,
      includeSubfolders,
      sortMode
    );
  }, [
    isSearching,
    items,
    isolatedFolderId,
    searchQuery,
    sortMode,
    scopedItems,
    selectedNode,
    includeSubfolders,
  ]);

  const previewIndex = useMemo(() => {
    if (!previewItemId) return -1;
    return displayedItems.findIndex((item) => item.id === previewItemId);
  }, [displayedItems, previewItemId]);

  const handleClosePreview = useCallback(() => {
    setPreviewItemId(null);
  }, []);

  const handleNavigatePreview = useCallback(
    (nextIndex: number) => {
      const target = displayedItems[nextIndex];
      if (target) {
        setPreviewItemId(target.id);
      }
    },
    [displayedItems]
  );

  const selectedFolderObj = useMemo(() => {
    if (!selectedNode) return null;
    return folders.find((f) => f.id === selectedNode.folderId) ?? null;
  }, [selectedNode, folders]);

  const breadcrumbSegments = useMemo(() => {
    if (!selectedNode?.dirPath) return [];
    return selectedNode.dirPath.split('/').filter(Boolean);
  }, [selectedNode]);

  const isSubfolderSelected = Boolean(selectedNode && selectedNode.dirPath !== '');

  return (
    <div className="lib-shell">
      <header className="lib-header">
        <div className="lib-brand">
          <div className="lib-logo">H</div>
          <div>
            <h1>HtmlShelf</h1>
            <p className="lib-subtitle">{tr('library.subtitle')}</p>
          </div>
        </div>

        <div className="lib-header-actions">
          {lastIndexedAt && (
            <span className="lib-last-indexed">
              {tr('library.lastIndexed', {
                time: formatDateTime(lastIndexedAt, lang),
              })}
            </span>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleAddFolder}
            disabled={indexing}
          >
            {tr('library.addFolder')}
          </button>
          <button
            type="button"
            className="btn"
            onClick={handleReindexAll}
            disabled={indexing || folders.length === 0}
          >
            {indexing ? tr('library.indexing') : tr('library.reindex')}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setShowSettings((prev) => !prev)}
          >
            {showSettings ? tr('library.hideSettings') : tr('library.settings')}
          </button>
          <LanguageSwitch
            language={lang}
            onChange={(nextLang) => void handleUpdateSettings({ language: nextLang })}
          />
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-link"
            title={tr('library.githubTitle')}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 16 16"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
            </svg>
            <span>{tr('library.githubLabel')}</span>
          </a>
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
            {tr('common.close')}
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

      <RecentStrip
        items={recentItems}
        language={lang}
        onOpenUrl={handleOpenRecentUrl}
      />

      <FolderBar
        folders={folderStatuses}
        language={lang}
        onReauthorize={handleReauthorizeFolder}
        onRemove={handleRemoveFolder}
      />

      {loaded && folders.length === 0 ? (
        <EmptyState language={lang} onAddFolder={handleAddFolder} />
      ) : (
        <>
          <IsolationTabs
            folders={folderStatuses}
            totalFileCount={items.length}
            activeFolderId={isolatedFolderId}
            language={lang}
            onSelect={handleSelectIsolation}
          />

          <div className="workspace-split">
            {!settings.sidebarCollapsed && (
              <SidebarTree
                trees={folderTrees}
                expandedKeys={expandedKeys}
                activePreset={expandPreset}
                selectedNode={selectedNode}
                isolatedFolderId={isolatedFolderId}
                language={lang}
                onRowClick={handleSidebarRowClick}
                onClearSelection={() => setSelectedNode(null)}
                onExpandToDepth={handleExpandToDepth}
                onCollapseSidebar={() =>
                  void handleUpdateSettings({ sidebarCollapsed: true })
                }
              />
            )}

            <main className="content-pane">
              <div className="content-toolbar">
                {settings.sidebarCollapsed && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      void handleUpdateSettings({ sidebarCollapsed: false })
                    }
                    title={tr('library.sidebarExpandTitle')}
                  >
                    {tr('library.sidebarExpandBtn')}
                  </button>
                )}

                <div className="search-box">
                  <input
                    type="search"
                    className="search-input"
                    placeholder={
                      activeIsolatedFolder
                        ? tr('library.searchPlaceholderFolder', {
                            name: activeIsolatedFolder.name,
                          })
                        : tr('library.searchPlaceholderAll')
                    }
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label={tr('library.searchAria')}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="search-clear"
                      aria-label={tr('library.searchClearAria')}
                      onClick={() => setSearchQuery('')}
                    >
                      ×
                    </button>
                  )}
                </div>

                <select
                  className="toolbar-select"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  aria-label={tr('library.sortAria')}
                >
                  <option value="modified-desc">{tr('library.sortModifiedDesc')}</option>
                  <option value="modified-asc">{tr('library.sortModifiedAsc')}</option>
                  <option value="title-asc">{tr('library.sortTitleAsc')}</option>
                </select>

                <span className="toolbar-count">
                  {tr('library.fileCount', { count: displayedItems.length })}
                </span>
              </div>

              {isSearching ? (
                <div className="content-context-bar">
                  <div className="context-info">
                    {tr('library.searchSummary', {
                      scope: activeIsolatedFolder
                        ? tr('library.scopeFolder', { name: activeIsolatedFolder.name })
                        : tr('library.scopeAll'),
                      query: searchQuery.trim(),
                      count: displayedItems.length,
                    })}
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setSearchQuery('')}
                  >
                    {tr('library.clearSearchBack')}
                  </button>
                </div>
              ) : (
                <div className="content-context-bar">
                  <nav className="breadcrumb" aria-label={tr('library.breadcrumbAria')}>
                    {isolatedFolderId === 'all' ? (
                      <button
                        type="button"
                        className={`crumb-btn ${selectedNode === null ? 'active' : ''}`}
                        onClick={() => setSelectedNode(null)}
                      >
                        {tr('library.allFolders')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={`crumb-btn ${
                          !selectedNode || selectedNode.dirPath === '' ? 'active' : ''
                        }`}
                        onClick={() => setSelectedNode(null)}
                      >
                        {activeIsolatedFolder?.name ?? tr('library.allFolders')}
                      </button>
                    )}

                    {isolatedFolderId === 'all' && selectedFolderObj && (
                      <>
                        <span className="crumb-sep">/</span>
                        <button
                          type="button"
                          className={`crumb-btn ${
                            selectedNode?.dirPath === '' ? 'active' : ''
                          }`}
                          onClick={() =>
                            setSelectedNode({
                              folderId: selectedFolderObj.id,
                              dirPath: '',
                            })
                          }
                        >
                          {selectedFolderObj.name}
                        </button>
                      </>
                    )}

                    {selectedNode &&
                      breadcrumbSegments.map((seg, idx) => {
                        const targetPath = breadcrumbSegments
                          .slice(0, idx + 1)
                          .join('/');
                        const isLast = idx === breadcrumbSegments.length - 1;
                        return (
                          <span key={targetPath} className="crumb-segment">
                            <span className="crumb-sep">/</span>
                            <button
                              type="button"
                              className={`crumb-btn ${isLast ? 'active' : ''}`}
                              onClick={() =>
                                setSelectedNode({
                                  folderId: selectedNode.folderId,
                                  dirPath: targetPath,
                                })
                              }
                            >
                              {seg}
                            </button>
                          </span>
                        );
                      })}
                  </nav>

                  <label
                    className="subfolder-toggle"
                    title={tr('library.includeSubfoldersTitle')}
                  >
                    <input
                      type="checkbox"
                      checked={includeSubfolders}
                      onChange={(e) => setIncludeSubfolders(e.target.checked)}
                    />
                    <span>{tr('library.includeSubfolders')}</span>
                    {!isSubfolderSelected && (
                      <span className="subfolder-hint">
                        {tr('library.rootIncludesAll')}
                      </span>
                    )}
                  </label>
                </div>
              )}

              {displayedItems.length === 0 ? (
                <div className="filtered-empty">
                  {isSearching
                    ? tr('library.emptySearch')
                    : scopedItems.length === 0
                      ? tr('library.emptyNoFiles')
                      : tr('library.emptyDirectDir')}
                </div>
              ) : isSearching ? (
                <div className="search-result-list" role="list">
                  {displayedItems.map((item) => {
                    const summary = item.description || item.headingsText;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className="search-result-row"
                        role="listitem"
                        onClick={() => handleOpenFile(item)}
                      >
                        <div className="search-result-main">
                          <div className="search-result-top">
                            <span className="search-result-title">{item.title}</span>
                            <span className="file-card-folder-tag">
                              {item.folderName}
                            </span>
                          </div>
                          <div className="search-result-path" title={item.relativePath}>
                            {item.relativePath}
                          </div>
                          {summary && (
                            <div className="search-result-desc">{summary}</div>
                          )}
                        </div>
                        <div className="search-result-meta">
                          <span>{formatDateTime(item.lastModified, lang)}</span>
                          <span>{formatFileSize(item.size, lang)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="card-grid">
                  {displayedItems.map((item) => (
                    <FileCard
                      key={item.id}
                      item={item}
                      language={lang}
                      onOpen={handleOpenFile}
                    />
                  ))}
                </div>
              )}
            </main>
          </div>
        </>
      )}

      {previewIndex >= 0 && (
        <PreviewModal
          items={displayedItems}
          currentIndex={previewIndex}
          folders={folders}
          language={lang}
          onNavigate={handleNavigatePreview}
          onOpenInNewTab={(item) => void handleOpenInNewTab(item)}
          onClose={handleClosePreview}
          onPermissionChange={handleRefreshCurrentPermissions}
        />
      )}
    </div>
  );
}
