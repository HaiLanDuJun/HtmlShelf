# HtmlShelf

**Your local library for AI-generated HTML files.**

AI coding tools now produce beautiful single-file HTML — specs, plans, reports, dashboards, prototypes. Then those files scatter across project folders and get lost. HtmlShelf keeps them on one shelf: indexed, searchable, and readable, right in your browser.

🌐 [htmlshelf.com](https://htmlshelf.com) · Chrome & Edge (Manifest V3) · 100% local, no uploads

[中文说明](#中文说明) · [Features](#features) · [Install](#install) · [Privacy](#privacy)

---

## Why

Markdown is for machines. The documents you actually *read and decide on* — implementation plans, comparison pages, review reports, interactive prototypes — are increasingly generated as HTML. Browsers can open them, but nothing helps you **find, organize, and comfortably read** them. HtmlShelf is that missing shelf.

## Features

### 📖 Reading enhancement for local HTML
Open any `file://` HTML page and HtmlShelf adds a floating outline panel:

- Table of contents built from `h1`–`h4`, click to smooth-scroll
- Reading progress bar and scroll-spy highlighting of the current section
- Collapses to a round button, `Alt+O` to toggle, hidden automatically when printing
- Rendered in a Shadow DOM — it never touches the page's own styles, scripts, or DOM

### 🗂️ A library for your AI HTML artifacts
Authorize one or more folders (read-only) and HtmlShelf indexes every `.html` / `.htm` inside, recursively:

- Extracts title, first heading, meta description, size, and modified time — **metadata only, never file contents**
- Live search across titles and headings, sorting by modified time or title
- **Flat view or folder tree view**, with expand-to-level controls (1 / 2 / 3 / all)
- Re-index on demand; if folder permission expires, the UI asks you to re-authorize — nothing fails silently

### 👀 In-page preview
Click a file to preview it in a sandboxed modal — no tab explosion:

- `sandbox` iframe with scripts allowed but **no same-origin access**, so previewed files can't reach the extension's data
- Previous / next navigation (arrow keys supported), "open in new tab" fallback for anything the sandbox can't render
- Click behavior is configurable: modal preview or new tab

### 🕘 Recent files
The last 30 local HTML pages you opened, one click away from the library page.

## Install

### From source (current)
```bash
git clone https://github.com/HaiLanDuJun/HtmlShelf.git
cd HtmlShelf
pnpm install
pnpm build
```
Then:

1. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**
2. Click **Load unpacked** and select the `dist/` folder
3. Open the extension details and turn on **"Allow access to file URLs"** — the popup will guide you if it's off

> Chrome Web Store and Edge Add-ons listings are on the way.

## Privacy

HtmlShelf is local-first by design:

- **No network requests. No analytics. No accounts.** Your files and metadata never leave your machine.
- Folder access is **read-only** and granted by you through the browser's directory picker; you can revoke it anytime.
- Only metadata (title, headings, size, timestamps) is indexed — never document contents.
- Permissions used: `file:///*` host access (to enhance local pages), `storage` / `unlimitedStorage` (settings, recent list, folder handles in IndexedDB). Nothing else.

Don't take our word for it — the code is right here. Audit it.

## Tech stack

Manifest V3 · TypeScript · Vite · React (extension pages) · framework-free content script · IndexedDB (`idb-keyval`) · Vitest

## Development

```bash
pnpm install     # install dependencies
pnpm build       # build to dist/
pnpm test        # run unit tests (Vitest)
npx tsc --noEmit # type check
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for project layout, invariants, and PR checks, and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the Manifest V3 runtime surfaces, storage split, and security boundaries.

## Roadmap

- [ ] Chrome Web Store & Edge Add-ons release
- [ ] One-click sharing: turn a local HTML file into a shareable link
- [ ] Full-text search across indexed files

## License

MIT

---

## 中文说明

**HtmlShelf — 给 AI 生成的 HTML 文件一个书架。**

AI 编程工具越来越爱产出单文件 HTML：方案、计划、汇报、仪表盘、交互原型……好看是好看，就是散落在各个项目文件夹里，过几天就找不到了。HtmlShelf 把它们收进浏览器里的一个书架：可索引、可搜索、可舒适阅读。

### 功能

- **📖 本地 HTML 阅读增强**：打开任意 `file://` 的 HTML 页面，自动生成悬浮大纲面板——`h1`–`h4` 目录点击滚动、阅读进度条、当前章节高亮、`Alt+O` 快捷键收起展开、打印时自动隐藏。面板用 Shadow DOM 隔离，绝不改动页面自身的样式和 DOM。
- **🗂️ AI 产物库**：授权一个或多个文件夹（只读），递归索引其中全部 `.html` / `.htm`，提取标题、首个标题、描述、大小、修改时间（**只存元数据，不存正文**）。支持实时搜索、排序、平铺/层级两种视图（层级视图可一键展开到第 1/2/3 层），权限失效会明确提示重新授权，不静默失败。
- **👀 页内预览**：点击文件在沙箱弹窗里直接预览，不用开一堆标签页。iframe 允许脚本但不给同源权限，预览文件碰不到插件数据；支持上一份/下一份（方向键）、新标签打开兜底；点击行为可在设置里切换。
- **🕘 最近打开**：最近访问的 30 个本地 HTML，在库页面顶部一键直达。

### 安装（源码方式）

```bash
git clone https://github.com/HaiLanDuJun/HtmlShelf.git
cd HtmlShelf
pnpm install
pnpm build
```

然后打开 `chrome://extensions`（Edge 为 `edge://extensions`），开启开发者模式 →「加载已解压的扩展程序」选择 `dist/` 文件夹 → 在扩展详情里打开**「允许访问文件网址」**（没开的话插件弹窗会图文引导你）。

> Chrome 应用商店与 Edge 加载项上架中。

### 隐私

纯本地运行：**零网络请求、零统计、零账号**。文件夹只读授权、随时可撤销；只索引元数据（标题、标题层级、大小、时间），不读正文。不信广告词——代码就在这个仓库里，自己查。

### 技术栈

Manifest V3 · TypeScript · Vite · React（扩展页）· 原生 TypeScript 内容脚本 · IndexedDB · Vitest

### 开发与架构

详见 [CONTRIBUTING.md](CONTRIBUTING.md)（目录结构、校验命令与设计约束）与 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)（Manifest V3 运行面、本地存储划分与安全边界）。

### 路线图

- [ ] Chrome 应用商店 / Edge 加载项正式上架
- [ ] 一键分享：把本地 HTML 变成可分享的链接
- [ ] 索引文件全文搜索

### 许可证

MIT
