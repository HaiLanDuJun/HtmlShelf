import { extractFallbackName } from '../shared/recent';
import { getSettings, recordRecentVisit, STORAGE_KEYS } from '../shared/storage';
import type { Settings } from '../shared/types';
import { OutlinePanelController } from './outline';

const INIT_FLAG = '__htmlShelfInitialized';

function resolvePageTitle(): string {
  const docTitle = document.title.replace(/\s+/g, ' ').trim();
  if (docTitle) return docTitle;

  const firstH1 = document.querySelector('h1');
  const h1Text = (firstH1?.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (h1Text) return h1Text;

  return extractFallbackName(window.location.href);
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

async function bootstrap(): Promise<void> {
  if (window.location.protocol !== 'file:') return;

  const win = window as unknown as Record<string, unknown>;
  if (win[INIT_FLAG]) return;
  win[INIT_FLAG] = true;

  const controller = new OutlinePanelController();

  // Record visit into recent list (max 30, deduped by URL)
  void recordRecentVisit({
    title: resolvePageTitle(),
    url: window.location.href,
    openedAt: Date.now(),
  }).catch(() => {
    // Ignore storage errors silently in content context
  });

  const settings = await getSettings();
  let currentLang = settings.language;
  if (settings.autoInjectOutline) {
    controller.mount(settings.defaultExpanded, currentLang);
  }

  // Alt+O toggles panel visibility (mounts expanded if auto-inject was off)
  window.addEventListener('keydown', (event: KeyboardEvent) => {
    if (isEditableTarget(event.target)) return;
    const isAltO =
      event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      (event.code === 'KeyO' || event.key.toLowerCase() === 'o');

    if (!isAltO) return;
    event.preventDefault();

    if (!controller.isMounted()) {
      controller.mount(true, currentLang);
    } else {
      controller.toggleVisibility();
    }
  });

  // React to live settings updates from popup or library page
  if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      const change = changes[STORAGE_KEYS.SETTINGS];
      if (!change?.newValue) return;
      const next = change.newValue as Partial<Settings>;

      if (next.language) {
        currentLang = next.language;
        controller.setLanguage(next.language);
      }

      if (next.autoInjectOutline === false && controller.isMounted()) {
        controller.setVisible(false);
      } else if (next.autoInjectOutline === true) {
        if (!controller.isMounted()) {
          controller.mount(next.defaultExpanded ?? true, currentLang);
        } else {
          controller.setVisible(true);
        }
      }
    });
  }
}

void bootstrap();
