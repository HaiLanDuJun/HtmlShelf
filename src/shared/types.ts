export interface Settings {
  autoInjectOutline: boolean;
  defaultExpanded: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  autoInjectOutline: true,
  defaultExpanded: true,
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
