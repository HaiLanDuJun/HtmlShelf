import { createTranslator } from '../../shared/i18n';
import { LanguageSwitch } from '../../shared/LanguageSwitch';
import type { Settings } from '../../shared/types';

interface SettingsDrawerProps {
  settings: Settings;
  onUpdate: (partial: Partial<Settings>) => void;
  onClose: () => void;
}

export function SettingsDrawer({ settings, onUpdate, onClose }: SettingsDrawerProps) {
  const tr = createTranslator(settings.language);

  return (
    <section className="settings-card" aria-label={tr('library.settingsAria')}>
      <div className="settings-card-header">
        <h2>{tr('library.settingsTitle')}</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
          {tr('library.settingsCollapse')}
        </button>
      </div>
      <div className="settings-grid">
        <div className="setting-row">
          <div>
            <div className="setting-label">{tr('library.settingLangLabel')}</div>
            <div className="setting-desc">{tr('library.settingLangDesc')}</div>
          </div>
          <LanguageSwitch
            language={settings.language}
            onChange={(language) => onUpdate({ language })}
          />
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-label">{tr('library.settingClickLabel')}</div>
            <div className="setting-desc">{tr('library.settingClickDesc')}</div>
          </div>
          <select
            className="toolbar-select"
            aria-label={tr('library.settingClickAria')}
            value={settings.fileClickBehavior}
            onChange={(e) =>
              onUpdate({
                fileClickBehavior: e.target.value as Settings['fileClickBehavior'],
              })
            }
          >
            <option value="modal">{tr('library.clickModalDefault')}</option>
            <option value="new-tab">{tr('library.clickNewTab')}</option>
          </select>
        </div>

        <label className="setting-row">
          <div>
            <div className="setting-label">{tr('library.settingAutoOutlineLabel')}</div>
            <div className="setting-desc">{tr('library.settingAutoOutlineDesc')}</div>
          </div>
          <span className="switch">
            <input
              type="checkbox"
              checked={settings.autoInjectOutline}
              onChange={(e) => onUpdate({ autoInjectOutline: e.target.checked })}
            />
            <span className="slider" />
          </span>
        </label>

        <label className="setting-row">
          <div>
            <div className="setting-label">{tr('library.settingDefaultExpandedLabel')}</div>
            <div className="setting-desc">{tr('library.settingDefaultExpandedDesc')}</div>
          </div>
          <span className="switch">
            <input
              type="checkbox"
              checked={settings.defaultExpanded}
              onChange={(e) => onUpdate({ defaultExpanded: e.target.checked })}
            />
            <span className="slider" />
          </span>
        </label>

        <div className="setting-row">
          <div>
            <div className="setting-label">{tr('library.settingShortcutLabel')}</div>
            <div className="setting-desc">{tr('library.settingShortcutDesc')}</div>
          </div>
          <kbd className="kbd">{tr('common.shortcutAltO')}</kbd>
        </div>
      </div>
    </section>
  );
}
