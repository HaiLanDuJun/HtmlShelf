import { t, type Language } from '../shared/i18n';
import outlineCss from './outline.css?inline';

export interface OutlineItem {
  element: HTMLElement;
  level: 1 | 2 | 3 | 4;
  text: string;
}

const HOST_ID = 'htmlshelf-outline-host';

/**
 * Scan document headings h1-h4 strictly in read-only mode.
 * Never mutates host DOM attributes, ids, or styles.
 */
export function scanHeadings(root: Document = document): OutlineItem[] {
  const nodes = root.querySelectorAll('h1, h2, h3, h4');
  const items: OutlineItem[] = [];

  for (const node of nodes) {
    if (!(node instanceof HTMLElement)) continue;
    // Skip anything accidentally inside our own shadow host (defensive)
    if (node.closest(`#${HOST_ID}`)) continue;

    const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!text) continue;

    const levelNum = Number(node.tagName.slice(1));
    if (levelNum < 1 || levelNum > 4) continue;

    items.push({
      element: node,
      level: levelNum as 1 | 2 | 3 | 4,
      text,
    });
  }

  return items;
}

export function findActiveHeadingIndex(items: OutlineItem[], thresholdPx = 110): number {
  if (items.length === 0) return -1;

  let activeIndex = 0;
  for (let i = 0; i < items.length; i++) {
    const rect = items[i].element.getBoundingClientRect();
    if (rect.top <= thresholdPx) {
      activeIndex = i;
    } else {
      break;
    }
  }
  return activeIndex;
}

export function calcReadingProgress(): number {
  const docEl = document.documentElement;
  const scrollTop = window.scrollY || docEl.scrollTop || 0;
  const maxScroll = Math.max(0, docEl.scrollHeight - window.innerHeight);
  if (maxScroll <= 0) return 100;
  const pct = Math.round((scrollTop / maxScroll) * 100);
  return Math.max(0, Math.min(100, pct));
}

function createSvgIcon(paths: string[], size = 16): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');

  for (const d of paths) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  }
  return svg;
}

export class OutlinePanelController {
  private host: HTMLDivElement | null = null;
  private panelEl: HTMLDivElement | null = null;
  private fabEl: HTMLButtonElement | null = null;
  private headerTitleEl: HTMLSpanElement | null = null;
  private collapseBtnEl: HTMLButtonElement | null = null;
  private emptyEl: HTMLDivElement | null = null;
  private hintEl: HTMLSpanElement | null = null;
  private topBtnEl: HTMLButtonElement | null = null;
  private topLabelEl: HTMLSpanElement | null = null;
  private progressFillEl: HTMLDivElement | null = null;
  private progressLabelEl: HTMLSpanElement | null = null;
  private itemButtons: HTMLButtonElement[] = [];
  private items: OutlineItem[] = [];
  private activeIndex = -1;
  private expanded = true;
  private visible = true;
  private lang: Language = 'en';
  private rafPending = false;
  private mounted = false;

  private readonly handleScrollOrResize = (): void => {
    if (this.rafPending) return;
    this.rafPending = true;
    window.requestAnimationFrame(() => {
      this.rafPending = false;
      this.syncScrollState();
    });
  };

  private readonly handleBeforePrint = (): void => {
    if (this.host) {
      this.host.style.display = 'none';
    }
  };

  private readonly handleAfterPrint = (): void => {
    if (this.host) {
      this.host.style.display = '';
    }
  };

  mount(defaultExpanded: boolean, lang: Language = 'en'): void {
    this.lang = lang;
    if (this.mounted) {
      this.applyLanguageTexts();
      this.setVisible(true);
      this.setExpanded(defaultExpanded);
      return;
    }

    const existing = document.getElementById(HOST_ID);
    if (existing) {
      existing.remove();
    }

    this.items = scanHeadings();
    this.expanded = defaultExpanded;
    this.visible = true;

    const host = document.createElement('div');
    host.id = HOST_ID;
    host.setAttribute('data-htmlshelf', 'true');

    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = outlineCss;
    shadow.appendChild(style);

    // Expanded floating panel
    const panel = document.createElement('div');
    panel.className = 'hs-panel';
    panel.setAttribute('role', 'navigation');

    // Progress bar at top of panel
    const progressTrack = document.createElement('div');
    progressTrack.className = 'hs-progress-track';
    const progressFill = document.createElement('div');
    progressFill.className = 'hs-progress-fill';
    progressTrack.appendChild(progressFill);
    panel.appendChild(progressTrack);

    // Header
    const header = document.createElement('div');
    header.className = 'hs-header';

    const titleGroup = document.createElement('div');
    titleGroup.className = 'hs-title-group';

    const dot = document.createElement('span');
    dot.className = 'hs-brand-dot';
    titleGroup.appendChild(dot);

    const headerTitle = document.createElement('span');
    headerTitle.className = 'hs-header-title';
    titleGroup.appendChild(headerTitle);

    const progressLabel = document.createElement('span');
    progressLabel.className = 'hs-progress-label';
    progressLabel.textContent = '0%';
    titleGroup.appendChild(progressLabel);

    const actions = document.createElement('div');
    actions.className = 'hs-header-actions';

    const collapseBtn = document.createElement('button');
    collapseBtn.type = 'button';
    collapseBtn.className = 'hs-icon-btn';
    collapseBtn.appendChild(createSvgIcon(['M18 15l-6-6-6 6'], 15));
    collapseBtn.addEventListener('click', () => this.setExpanded(false));
    actions.appendChild(collapseBtn);

    header.appendChild(titleGroup);
    header.appendChild(actions);
    panel.appendChild(header);

    // Body: heading list or empty state
    const body = document.createElement('div');
    body.className = 'hs-body';

    this.itemButtons = [];
    this.emptyEl = null;
    if (this.items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'hs-empty';
      body.appendChild(empty);
      this.emptyEl = empty;
    } else {
      const list = document.createElement('ul');
      list.className = 'hs-list';

      this.items.forEach((item, index) => {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `hs-item-btn hs-level-${item.level}`;
        btn.textContent = item.text;
        btn.title = item.text;
        btn.addEventListener('click', () => {
          item.element.scrollIntoView({ behavior: 'smooth', block: 'start' });
          this.setActiveIndex(index);
        });
        li.appendChild(btn);
        list.appendChild(li);
        this.itemButtons.push(btn);
      });

      body.appendChild(list);
    }
    panel.appendChild(body);

    // Footer: shortcut hint & back-to-top button
    const footer = document.createElement('div');
    footer.className = 'hs-footer';

    const hint = document.createElement('span');
    hint.className = 'hs-shortcut-hint';
    footer.appendChild(hint);

    const topBtn = document.createElement('button');
    topBtn.type = 'button';
    topBtn.className = 'hs-top-btn';
    topBtn.appendChild(createSvgIcon(['M12 19V5', 'M5 12l7-7 7 7'], 13));
    const topLabel = document.createElement('span');
    topBtn.appendChild(topLabel);
    topBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    footer.appendChild(topBtn);

    panel.appendChild(footer);

    // Collapsed circular FAB button
    const fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'hs-fab';
    fab.appendChild(
      createSvgIcon(['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'], 20)
    );
    fab.addEventListener('click', () => this.setExpanded(true));

    shadow.appendChild(panel);
    shadow.appendChild(fab);

    // Mount onto documentElement so host body CSS/children selectors are untouched
    document.documentElement.appendChild(host);

    this.host = host;
    this.panelEl = panel;
    this.fabEl = fab;
    this.headerTitleEl = headerTitle;
    this.collapseBtnEl = collapseBtn;
    this.hintEl = hint;
    this.topBtnEl = topBtn;
    this.topLabelEl = topLabel;
    this.progressFillEl = progressFill;
    this.progressLabelEl = progressLabel;
    this.mounted = true;

    this.applyLanguageTexts();
    this.applyStateClasses();
    this.syncScrollState();

    window.addEventListener('scroll', this.handleScrollOrResize, { passive: true });
    window.addEventListener('resize', this.handleScrollOrResize, { passive: true });
    window.addEventListener('beforeprint', this.handleBeforePrint);
    window.addEventListener('afterprint', this.handleAfterPrint);
  }

  setLanguage(lang: Language): void {
    this.lang = lang;
    if (this.mounted) {
      this.applyLanguageTexts();
    }
  }

  isMounted(): boolean {
    return this.mounted;
  }

  isVisible(): boolean {
    return this.mounted && this.visible;
  }

  setExpanded(expanded: boolean): void {
    this.expanded = expanded;
    this.applyStateClasses();
    if (expanded) {
      this.syncScrollState();
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.applyStateClasses();
    if (visible) {
      this.syncScrollState();
    }
  }

  toggleVisibility(): void {
    if (!this.mounted) {
      this.mount(true, this.lang);
      return;
    }
    this.setVisible(!this.visible);
  }

  destroy(): void {
    if (!this.mounted) return;
    window.removeEventListener('scroll', this.handleScrollOrResize);
    window.removeEventListener('resize', this.handleScrollOrResize);
    window.removeEventListener('beforeprint', this.handleBeforePrint);
    window.removeEventListener('afterprint', this.handleAfterPrint);
    this.host?.remove();
    this.host = null;
    this.panelEl = null;
    this.fabEl = null;
    this.headerTitleEl = null;
    this.collapseBtnEl = null;
    this.emptyEl = null;
    this.hintEl = null;
    this.topBtnEl = null;
    this.topLabelEl = null;
    this.progressFillEl = null;
    this.progressLabelEl = null;
    this.itemButtons = [];
    this.items = [];
    this.activeIndex = -1;
    this.mounted = false;
  }

  private applyLanguageTexts(): void {
    const lang = this.lang;
    this.panelEl?.setAttribute('aria-label', t(lang, 'outline.navAria'));
    if (this.headerTitleEl) {
      this.headerTitleEl.textContent = t(lang, 'outline.title');
    }
    if (this.collapseBtnEl) {
      this.collapseBtnEl.title = t(lang, 'outline.collapseTitle');
      this.collapseBtnEl.setAttribute('aria-label', t(lang, 'outline.collapseAria'));
    }
    if (this.emptyEl) {
      this.emptyEl.textContent = t(lang, 'outline.empty');
    }
    if (this.hintEl) {
      this.hintEl.textContent = t(lang, 'outline.hint');
    }
    if (this.topBtnEl) {
      this.topBtnEl.title = t(lang, 'outline.topTitle');
    }
    if (this.topLabelEl) {
      this.topLabelEl.textContent = t(lang, 'outline.topLabel');
    }
    if (this.fabEl) {
      this.fabEl.title = t(lang, 'outline.fabTitle');
      this.fabEl.setAttribute('aria-label', t(lang, 'outline.fabAria'));
    }
  }

  private applyStateClasses(): void {
    if (!this.panelEl || !this.fabEl || !this.host) return;
    if (!this.visible) {
      this.host.classList.add('hs-hidden');
      return;
    }
    this.host.classList.remove('hs-hidden');
    if (this.expanded) {
      this.panelEl.classList.remove('hs-hidden');
      this.fabEl.classList.add('hs-hidden');
    } else {
      this.panelEl.classList.add('hs-hidden');
      this.fabEl.classList.remove('hs-hidden');
    }
  }

  private setActiveIndex(index: number): void {
    if (index === this.activeIndex) return;
    if (this.activeIndex >= 0 && this.itemButtons[this.activeIndex]) {
      this.itemButtons[this.activeIndex].classList.remove('hs-active');
    }
    this.activeIndex = index;
    if (index >= 0 && this.itemButtons[index]) {
      const btn = this.itemButtons[index];
      btn.classList.add('hs-active');
      if (this.expanded && this.visible) {
        btn.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  private syncScrollState(): void {
    if (!this.mounted) return;
    const pct = calcReadingProgress();
    if (this.progressFillEl) {
      this.progressFillEl.style.width = `${pct}%`;
    }
    if (this.progressLabelEl) {
      this.progressLabelEl.textContent = `${pct}%`;
    }

    if (this.items.length > 0) {
      const nextIndex = findActiveHeadingIndex(this.items);
      this.setActiveIndex(nextIndex);
    }
  }
}
