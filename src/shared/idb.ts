import { get, set } from 'idb-keyval';
import type { IndexedHtmlItem, StoredFolder } from './types';

const IDB_KEYS = {
  FOLDERS: 'htmlshelf:folders',
  INDEX: 'htmlshelf:index',
  LAST_INDEXED_AT: 'htmlshelf:lastIndexedAt',
} as const;

export async function getStoredFolders(): Promise<StoredFolder[]> {
  const folders = await get<StoredFolder[]>(IDB_KEYS.FOLDERS);
  return Array.isArray(folders) ? folders : [];
}

export async function saveStoredFolders(folders: StoredFolder[]): Promise<void> {
  await set(IDB_KEYS.FOLDERS, folders);
}

export async function getIndexedItems(): Promise<IndexedHtmlItem[]> {
  const items = await get<IndexedHtmlItem[]>(IDB_KEYS.INDEX);
  return Array.isArray(items) ? items : [];
}

export async function saveIndexedItems(items: IndexedHtmlItem[]): Promise<void> {
  await set(IDB_KEYS.INDEX, items);
}

export async function getLastIndexedAt(): Promise<number | null> {
  const ts = await get<number>(IDB_KEYS.LAST_INDEXED_AT);
  return typeof ts === 'number' && Number.isFinite(ts) ? ts : null;
}

export async function saveLastIndexedAt(timestamp: number): Promise<void> {
  await set(IDB_KEYS.LAST_INDEXED_AT, timestamp);
}
