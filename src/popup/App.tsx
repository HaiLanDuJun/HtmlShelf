import { useEffect, useState } from 'react';
import { getRecentItems, getSettings, saveSettings } from '../shared/storage';
import { DEFAULT_SETTINGS, type Settings } from '../shared/types';

export default function App() {
  const [fileAccessAllowed, setFileAccessAllowed] = useState<boolean | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [recentCount, setRecentCount] = useState(0);

  useEffect(() => {
    if (
      typeof chrome !== 'undefined' &&
      chrome.extension?.isAllowedFileSchemeAccess
    ) {
      chrome.extension.isAllowedFileSchemeAccess((isAllowed) => {
        setFileAccessAllowed(Boolean(isAllowed));
      });
    } else {
      setFileAccessAllowed(true);
    }

    void getSettings().then(setSettings);
    void getRecentItems().then((items) => setRecentCount(items.length));
  }, []);

  const handleOpenExtensionSettings = () => {
    const extId =
      typeof chrome !== 'undefined' && chrome.runtime?.id
        ? chrome.runtime.id
        : '';
    const url = `chrome://extensions/?id=${extId}`;
    if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
      void chrome.tabs.create({ url });
    } else {
      window.open(url, '_blank', 'noopener');
    }
  };

  const handleOpenLibrary = () => {
    const url =
      typeof chrome !== 'undefined' && chrome.runtime?.getURL
        ? chrome.runtime.getURL('library.html')
        : 'library.html';
    if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
      void chrome.tabs.create({ url });
    } else {
      window.open(url, '_blank', 'noopener');
    }
  };

  const handleToggleSetting = async (partial: Partial<Settings>) => {
    const next = await saveSettings(partial);
    setSettings(next);
  };

  return (
    <div className="popup-wrap">
      <header className="popup-header">
        <div className="popup-brand">
          <div className="popup-logo">H</div>
          <div>
            <h1>HtmlShelf</h1>
            <p>AI HTML 产物本地管理器</p>
          </div>
        </div>
        <span className="recent-pill">最近 {recentCount} 条</span>
      </header>

      {fileAccessAllowed === null ? (
        <div className="status-card">
          <div className="status-title">正在检测 file:// 文件访问权限…</div>
        </div>
      ) : fileAccessAllowed ? (
        <div className="status-card status-ok">
          <div className="status-title">
            <span className="status-dot status-dot-ok" />
            <span>内容脚本可用 · 已开启 file:// 访问</span>
          </div>
          <p className="status-desc">
            打开本地 .html / .htm 文件时，右侧将自动出现大纲面板并记录到「最近打开」。
          </p>
        </div>
      ) : (
        <div className="status-card status-warn">
          <div className="status-title">
            <span className="status-dot status-dot-warn" />
            <span>内容脚本暂不可用 · 未开启文件网址访问</span>
          </div>
          <p className="status-desc">
            Chrome / Edge 默认禁止扩展读取本地 <code>file://</code> 页面，需手动开启一次开关：
          </p>

          <div className="guide-illustration" aria-hidden="true">
            <svg viewBox="0 0 300 68" width="100%" height="64">
              <rect x="2" y="2" width="296" height="64" rx="8" fill="#f8fafc" stroke="#cbd5e1" />
              <text x="14" y="25" fontSize="11" fontWeight="700" fill="#0f172a">
                允许访问文件网址 (Allow access to file URLs)
              </text>
              <text x="14" y="45" fontSize="10" fill="#64748b">
                开启后即可在本地 file:// HTML 中自动生成大纲
              </text>
              <rect x="242" y="22" width="40" height="22" rx="11" fill="#4f46e5" />
              <circle cx="271" cy="33" r="8" fill="#ffffff" />
            </svg>
          </div>

          <ol className="guide-steps">
            <li>点击下方按钮打开 HtmlShelf 扩展详情页</li>
            <li>向下滚动找到「允许访问文件网址」开关并打开</li>
            <li>切回本地 HTML 标签页按 F5 刷新即可生效</li>
          </ol>

          <button
            type="button"
            className="btn btn-warn"
            onClick={handleOpenExtensionSettings}
          >
            前往开启文件网址权限
          </button>
        </div>
      )}

      <button type="button" className="btn btn-primary" onClick={handleOpenLibrary}>
        打开 HtmlShelf 文档库
      </button>

      <section className="card" aria-label="快捷设置">
        <div className="card-title">大纲设置</div>

        <label className="toggle-row">
          <div>
            <div className="toggle-label">自动注入大纲</div>
            <div className="toggle-sub">打开本地 HTML 时自动显示目录面板</div>
          </div>
          <span className="switch">
            <input
              type="checkbox"
              checked={settings.autoInjectOutline}
              onChange={(e) =>
                void handleToggleSetting({ autoInjectOutline: e.target.checked })
              }
            />
            <span className="slider" />
          </span>
        </label>

        <label className="toggle-row">
          <div>
            <div className="toggle-label">面板默认展开</div>
            <div className="toggle-sub">关闭则默认显示为小圆钮</div>
          </div>
          <span className="switch">
            <input
              type="checkbox"
              checked={settings.defaultExpanded}
              onChange={(e) =>
                void handleToggleSetting({ defaultExpanded: e.target.checked })
              }
            />
            <span className="slider" />
          </span>
        </label>

        <div className="shortcut-row">
          <span>点击文件卡片时</span>
          <select
            className="popup-select"
            aria-label="点击文件卡片时"
            value={settings.fileClickBehavior}
            onChange={(e) =>
              void handleToggleSetting({
                fileClickBehavior: e.target.value as Settings['fileClickBehavior'],
              })
            }
          >
            <option value="modal">弹窗预览</option>
            <option value="new-tab">新标签打开</option>
          </select>
        </div>

        <div className="shortcut-row">
          <span>切换面板显隐快捷键</span>
          <kbd className="kbd">Alt + O</kbd>
        </div>
      </section>

      <div className="popup-footer">纯本地运行 · 不上传任何文件内容或元数据</div>
    </div>
  );
}
