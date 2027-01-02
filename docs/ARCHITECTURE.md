# HtmlShelf Architecture

This document summarizes how HtmlShelf is structured, how local data is stored, and which security boundaries preserve its local-first guarantees. For setup and PR checks, see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Manifest V3 Runtime Surfaces

HtmlShelf ships as a single Manifest V3 extension with three focused runtime surfaces:

| Surface | Entry / Path | Responsibility |
| :--- | :--- | :--- |
| Content script | `src/content/` | Framework-free script injected at `document_idle` on `file:///*.html` and `file:///*.htm`. Renders the floating outline panel (`h1`–`h4` table of contents, scroll-spy, reading progress bar, `Alt+O` toggle, hidden when printing) inside an isolated Shadow DOM so host styles, scripts, and DOM nodes are never mutated. |
| Library page | `src/library/` | React UI for read-only folder authorization, recursive indexing, live search, flat vs. folder-tree views (expand to level 1 / 2 / 3 / all), recent strip, settings drawer, and sandboxed modal preview. |
| Toolbar popup | `src/popup/` | Compact popup that checks `file://` scheme access (`chrome.extension.isAllowedFileSchemeAccess`) and guides users to enable **"Allow access to file URLs"** when it is turned off. |

Shared logic lives under `src/shared/` (types, metadata extraction, tree builder, i18n, storage adapters, and Vitest unit tests).

## Split Local Storage Design

All state stays strictly on-device—there is no backend, no sync service, and no telemetry:

### 1. `chrome.storage.local` (`src/shared/storage.ts`)

Stores small extension preferences and browsing history:

| Key | Contents |
| :--- | :--- |
| `htmlshelf_settings` | User preferences: `autoInjectOutline`, `defaultExpanded`, `fileClickBehavior` (`modal` or `new-tab`), `isolatedFolderId`, `sidebarCollapsed`, and `language` (`en` or `zh-CN`). |
| `htmlshelf_recent` | Recently opened local HTML pages (`RecentItem[]`: `url`, `title`, `openedAt`), managed as an LRU list capped at `MAX_RECENT_ITEMS` (30). |

### 2. IndexedDB via `idb-keyval` (`src/shared/idb.ts`)

Stores structured-cloneable directory handles and the metadata index:

| Key | Contents |
| :--- | :--- |
| `htmlshelf:folders` | Persisted read-only `FileSystemDirectoryHandle` entries (`StoredFolder[]`). |
| `htmlshelf:index` | Extracted metadata records (`IndexedHtmlItem[]`) — never full HTML bodies. |
| `htmlshelf:lastIndexedAt` | Timestamp of the most recent successful indexing pass. |

## Recursive Indexing & Security Boundaries

### Metadata-Only Indexing (`src/shared/indexer.ts`)

- Recursively walks authorized folders using the File System Access API in read-only mode (`{ mode: 'read' }`).
- Skips dot-directories (e.g., `.git`, `.vscode`) and `node_modules`.
- Reads only `.html` and `.htm` files and extracts `title`, `firstH1`, `description`, `headingsText`, `size`, and `lastModified` via `extractHtmlMetadata`. Raw file contents are discarded immediately after extraction.
- Checks `queryPermission({ mode: 'read' })` before indexing; if permission has expired, it throws a localized error prompting the user to re-authorize rather than failing silently.

### Sandboxed In-Page Preview (`src/library/components/PreviewModal.tsx`)

- Resolves the target file on demand via `resolveIndexedFile` (requesting read permission only if needed) and creates a temporary `Blob` URL (`URL.createObjectURL`).
- Revokes previous and unmounted `Blob` URLs cleanly to prevent memory leaks.
- Renders previews inside a `sandbox` `<iframe>` without same-origin access so previewed local HTML scripts cannot access extension storage, IndexedDB, or `chrome.*` APIs.
- Supports `Escape` to close, `ArrowLeft` / `ArrowRight` for previous/next navigation (ignored while typing inside form fields), and an "open in new tab" fallback when needed.
