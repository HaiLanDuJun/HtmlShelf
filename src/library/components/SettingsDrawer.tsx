import type { Settings } from '../../shared/types';

interface SettingsDrawerProps {
  settings: Settings;
  onUpdate: (partial: Partial<Settings>) => void;
  onClose: () => void;
}

export function SettingsDrawer({ settings, onUpdate, onClose }: SettingsDrawerProps) {
  return (
    <section className="settings-card" aria-label="大纲插件设置">
      <div className="settings-card-header">
        <h2>扩展设置</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
          收起设置
        </button>
      </div>
      <div className="settings-grid">
        <div className="setting-row">
          <div>
            <div className="setting-label">点击文件时</div>
            <div className="setting-desc">选择点击文件卡片后的打开方式</div>
          </div>
          <select
            className="toolbar-select"
            aria-label="点击文件时的行为"
            value={settings.fileClickBehavior}
            onChange={(e) =>
              onUpdate({
                fileClickBehavior: e.target.value as Settings['fileClickBehavior'],
              })
            }
          >
            <option value="modal">弹窗预览（默认）</option>
            <option value="new-tab">新标签打开</option>
          </select>
        </div>

        <label className="setting-row">
          <div>
            <div className="setting-label">自动注入大纲面板</div>
            <div className="setting-desc">打开 file:// 本地 HTML 时自动显示右侧目录</div>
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
            <div className="setting-label">面板默认展开</div>
            <div className="setting-desc">关闭后默认收起为右下角小圆钮</div>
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
            <div className="setting-label">快速切换面板显隐</div>
            <div className="setting-desc">在任意本地 HTML 页面按下快捷键</div>
          </div>
          <kbd className="kbd">Alt + O</kbd>
        </div>
      </div>
    </section>
  );
}
