import { useEffect, useMemo, useState } from 'react';
import { createTranslator, detectBrowserLanguage } from '../shared/i18n';
import { LanguageSwitch } from '../shared/LanguageSwitch';
import {
  getRecentItems,
  getSettings,
  saveSettings,
  STORAGE_KEYS,
} from '../shared/storage';
import { DEFAULT_SETTINGS, type Settings } from '../shared/types';

export default function App() {
  const [fileAccessAllowed, setFileAccessAllowed] = useState<boolean | null>(null);
  const [settings, setSettings] = useState<Settings>(() => ({
    ...DEFAULT_SETTINGS,
    language: detectBrowserLanguage(),
  }));
  const [recentCount, setRecentCount] = useState(0);

  const lang = settings.language;
  const tr = useMemo(() => createTranslator(lang), [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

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

    if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
      const listener = (
        changes: Record<string, chrome.storage.StorageChange>,
        areaName: string
      ) => {
        if (areaName !== 'local') return;
        if (changes[STORAGE_KEYS.SETTINGS]?.newValue) {
          const updated = changes[STORAGE_KEYS.SETTINGS].newValue as Partial<Settings>;
          setSettings((prev) => ({ ...prev, ...updated }));
        }
      };
      chrome.storage.onChanged.addListener(listener);
      return () => chrome.storage.onChanged.removeListener(listener);
    }
    return undefined;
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
            <p>{tr('popup.subtitle')}</p>
          </div>
        </div>
        <span className="recent-pill">
          {tr('popup.recentPill', { count: recentCount })}
        </span>
      </header>

      {fileAccessAllowed === null ? (
        <div className="status-card">
          <div className="status-title">{tr('popup.checkingAccess')}</div>
        </div>
      ) : fileAccessAllowed ? (
        <div className="status-card status-ok">
          <div className="status-title">
            <span className="status-dot status-dot-ok" />
            <span>{tr('popup.accessOkTitle')}</span>
          </div>
          <p className="status-desc">{tr('popup.accessOkDesc')}</p>
        </div>
      ) : (
        <div className="status-card status-warn">
          <div className="status-title">
            <span className="status-dot status-dot-warn" />
            <span>{tr('popup.accessWarnTitle')}</span>
          </div>
          <p className="status-desc">{tr('popup.accessWarnDesc')}</p>

          <div className="guide-illustration" aria-hidden="true">
            <svg viewBox="0 0 300 68" width="100%" height="64">
              <rect x="2" y="2" width="296" height="64" rx="8" fill="#f8fafc" stroke="#cbd5e1" />
              <text x="14" y="25" fontSize="11" fontWeight="700" fill="#0f172a">
                {tr('popup.svgToggleTitle')}
              </text>
              <text x="14" y="45" fontSize="10" fill="#64748b">
                {tr('popup.svgToggleSub')}
              </text>
              <rect x="242" y="22" width="40" height="22" rx="11" fill="#4f46e5" />
              <circle cx="271" cy="33" r="8" fill="#ffffff" />
            </svg>
          </div>

          <ol className="guide-steps">
            <li>{tr('popup.guideStep1')}</li>
            <li>{tr('popup.guideStep2')}</li>
            <li>{tr('popup.guideStep3')}</li>
          </ol>

          <button
            type="button"
            className="btn btn-warn"
            onClick={handleOpenExtensionSettings}
          >
            {tr('popup.openExtSettingsBtn')}
          </button>
        </div>
      )}

      <button type="button" className="btn btn-primary" onClick={handleOpenLibrary}>
        {tr('popup.openLibraryBtn')}
      </button>

      <section className="card" aria-label={tr('popup.settingsAria')}>
        <div className="card-title">{tr('popup.settingsTitle')}</div>

        <label className="toggle-row">
          <div>
            <div className="toggle-label">{tr('popup.autoOutlineLabel')}</div>
            <div className="toggle-sub">{tr('popup.autoOutlineSub')}</div>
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
            <div className="toggle-label">{tr('popup.defaultExpandedLabel')}</div>
            <div className="toggle-sub">{tr('popup.defaultExpandedSub')}</div>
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
          <span>{tr('popup.clickBehaviorLabel')}</span>
          <select
            className="popup-select"
            aria-label={tr('library.settingClickAria')}
            value={settings.fileClickBehavior}
            onChange={(e) =>
              void handleToggleSetting({
                fileClickBehavior: e.target.value as Settings['fileClickBehavior'],
              })
            }
          >
            <option value="modal">{tr('library.clickModal')}</option>
            <option value="new-tab">{tr('library.clickNewTab')}</option>
          </select>
        </div>

        <div className="shortcut-row">
          <span>{tr('popup.shortcutLabel')}</span>
          <kbd className="kbd">{tr('common.shortcutAltO')}</kbd>
        </div>
      </section>

      <footer className="popup-bottom-bar">
        <span className="popup-footer">{tr('popup.footer')}</span>
        <LanguageSwitch
          language={lang}
          onChange={(nextLang) => void handleToggleSetting({ language: nextLang })}
        />
      </footer>
    </div>
  );
}
