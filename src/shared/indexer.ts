import { extractHtmlMetadata } from './metadata';
import type { IndexedHtmlItem, StoredFolder } from './types';

const SKIP_DIRS = new Set(['node_modules']);

function shouldSkipDirectory(name: string): boolean {
  return name.startsWith('.') || SKIP_DIRS.has(name);
}

function isHtmlFile(name: string): boolean {
  const lower = name.toLowerCase();
  return lower.endsWith('.html') || lower.endsWith('.htm');
}

export async function checkFolderPermission(
  handle: FileSystemDirectoryHandle
): Promise<PermissionState> {
  if (typeof handle.queryPermission !== 'function') {
    return 'granted';
  }
  return handle.queryPermission({ mode: 'read' });
}

export async function requestFolderPermission(
  handle: FileSystemDirectoryHandle
): Promise<PermissionState> {
  if (typeof handle.requestPermission !== 'function') {
    return 'granted';
  }
  return handle.requestPermission({ mode: 'read' });
}

async function scanDirectoryRecursive(
  dirHandle: FileSystemDirectoryHandle,
  folder: StoredFolder,
  prefix: string,
  results: IndexedHtmlItem[]
): Promise<void> {
  for await (const [name, entry] of dirHandle.entries()) {
    if (entry.kind === 'directory') {
      if (shouldSkipDirectory(name)) continue;
      const nextPrefix = prefix ? `${prefix}/${name}` : name;
      await scanDirectoryRecursive(
        entry as FileSystemDirectoryHandle,
        folder,
        nextPrefix,
        results
      );
      continue;
    }

    if (entry.kind === 'file' && isHtmlFile(name)) {
      const fileHandle = entry as FileSystemFileHandle;
      const file = await fileHandle.getFile();
      const html = await file.text();
      const meta = extractHtmlMetadata(html, name);
      const relativePath = prefix ? `${prefix}/${name}` : name;

      results.push({
        id: `${folder.id}::${relativePath}`,
        folderId: folder.id,
        folderName: folder.name,
        relativePath,
        fileName: name,
        title: meta.title || name,
        firstH1: meta.firstH1,
        description: meta.description,
        headingsText: meta.headingsText,
        size: file.size,
        lastModified: file.lastModified,
      });
    }
  }
}

export async function indexFolder(folder: StoredFolder): Promise<IndexedHtmlItem[]> {
  const permission = await checkFolderPermission(folder.handle);
  if (permission !== 'granted') {
    throw new Error(`文件夹「${folder.name}」读取权限已失效，请点击“重新授权”。`);
  }

  const results: IndexedHtmlItem[] = [];
  await scanDirectoryRecursive(folder.handle, folder, '', results);
  return results;
}

export async function resolveIndexedFile(
  folderHandle: FileSystemDirectoryHandle,
  relativePath: string
): Promise<File> {
  let permission = await checkFolderPermission(folderHandle);
  if (permission !== 'granted') {
    permission = await requestFolderPermission(folderHandle);
  }
  if (permission !== 'granted') {
    throw new Error('未获得文件夹读取权限，请先在文件夹卡片上点击“重新授权”。');
  }

  const segments = relativePath.split('/').filter(Boolean);
  if (segments.length === 0) {
    throw new Error('无效的相对路径。');
  }

  let currentDir: FileSystemDirectoryHandle = folderHandle;
  for (let i = 0; i < segments.length - 1; i++) {
    currentDir = await currentDir.getDirectoryHandle(segments[i]);
  }

  const fileName = segments[segments.length - 1];
  const fileHandle = await currentDir.getFileHandle(fileName);
  return fileHandle.getFile();
}

export async function createIndexedFileObjectUrl(
  folderHandle: FileSystemDirectoryHandle,
  relativePath: string
): Promise<string> {
  const file = await resolveIndexedFile(folderHandle, relativePath);
  return URL.createObjectURL(file);
}

export async function openIndexedFile(
  folderHandle: FileSystemDirectoryHandle,
  relativePath: string
): Promise<void> {
  const objectUrl = await createIndexedFileObjectUrl(folderHandle, relativePath);

  if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
    await chrome.tabs.create({ url: objectUrl });
  } else {
    window.open(objectUrl, '_blank', 'noopener');
  }
}
