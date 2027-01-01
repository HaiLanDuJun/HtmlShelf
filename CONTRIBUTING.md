# Contributing to HtmlShelf

Thank you for contributing to HtmlShelf! Please keep changes focused, small, and faithful to the extension's local-first architecture.

## Prerequisites

- Node.js (LTS recommended)
- `pnpm`

```bash
pnpm install
```

## Project Structure

| Path | Responsibility |
| :--- | :--- |
| `src/content/` | Framework-free content script injecting the Shadow DOM outline panel on `file://` HTML pages |
| `src/library/` | Library page UI for folder authorization, recursive indexing, search, tree/flat views, and sandboxed preview |
| `src/popup/` | Browser toolbar popup UI and `file://` access guidance |
| `src/shared/` | Shared types, storage helpers, and utilities |
| `public/` | Extension `manifest.json`, icons, and `_locales/` i18n assets |
| `test-fixtures/` | Sample local HTML files for manual outline and preview verification |
| `scripts/verify-manifest.mjs` | Post-build Manifest V3 validation check |
| `website/` | Static landing page assets for `htmlshelf.com` |

## Development & Verification

```bash
pnpm dev              # start Vite dev server
pnpm typecheck        # run TypeScript check (tsc --noEmit)
pnpm test             # run unit tests (Vitest)
pnpm build            # build extension + content script + verify manifest
pnpm verify:manifest  # run Manifest V3 verification only
```

Before opening a pull request, run `pnpm typecheck`, `pnpm test`, and `pnpm build`, and walk through the manual checklist in [MANUAL-CHECK.md](MANUAL-CHECK.md) when touching extension behavior or `file://` UI.

## Privacy & Design Invariants

All changes must preserve these guarantees:

1. **100% local-first**: No network requests, telemetry, analytics, or external uploads.
2. **Metadata only**: Folder indexing stores titles, headings, sizes, and timestamps—never full document contents.
3. **Style & DOM isolation**: The floating outline panel renders inside a Shadow DOM and must not mutate the host page's styles or scripts.
4. **Sandboxed previews**: In-page previews run inside a sandboxed `iframe` without same-origin access to extension data.
5. **Minimal permissions**: Do not add unnecessary permissions to `public/manifest.json`.
