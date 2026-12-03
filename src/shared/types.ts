export type Language = 'zh-CN' | 'en';
export type FileClickBehavior = 'modal' | 'new-tab';

export interface Settings {
  autoInjectOutline: boolean;
  defaultExpanded: boolean;
  fileClickBehavior: FileClickBehavior;
  isolatedFolderId: string;
  sidebarCollapsed: boolean;
  language: Language;
}

export const DEFAULT_SETTINGS: Settings = {
  autoInjectOutline: true,
  defaultExpanded: true,
  fileClickBehavior: 'modal',
  isolatedFolderId: 'all',
  sidebarCollapsed: false,
  language: 'en',
};

export interface RecentItem {
  title: string;
  url: string;
  openedAt: number;
}

export interface StoredFolder {
  id: string;
  name: string;
  handle: FileSystemDirectoryHandle;
  addedAt: number;
}

export interface IndexedHtmlItem {
  id: string;
  folderId: string;
  folderName: string;
  relativePath: string;
  fileName: string;
  title: string;
  firstH1: string;
  description: string;
  headingsText: string;
  size: number;
  lastModified: number;
}

export type SortMode = 'modified-desc' | 'modified-asc' | 'title-asc';
