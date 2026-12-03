import { useEffect, useRef, useState } from 'react';
import { formatFileSize } from '../../shared/format';
import { createTranslator, type Language } from '../../shared/i18n';
import { createIndexedFileObjectUrl } from '../../shared/indexer';
import type { IndexedHtmlItem, StoredFolder } from '../../shared/types';

interface PreviewModalProps {
  items: IndexedHtmlItem[];
  currentIndex: number;
  folders: StoredFolder[];
  language: Language;
  onNavigate: (nextIndex: number) => void;
  onOpenInNewTab: (item: IndexedHtmlItem) => void;
  onClose: () => void;
  onPermissionChange: () => void;
}

export function PreviewModal({
  items,
  currentIndex,
  folders,
  language,
  onNavigate,
  onOpenInNewTab,
  onClose,
  onPermissionChange,
}: PreviewModalProps) {
  const item = items[currentIndex];
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const tr = createTranslator(language);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < items.length - 1;

  // Lock background scroll while modal is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Keyboard shortcuts: Esc to close, Left/Right arrows to switch prev/next
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === 'ArrowLeft' && hasPrev) {
        event.preventDefault();
        onNavigate(currentIndex - 1);
      } else if (event.key === 'ArrowRight' && hasNext) {
        event.preventDefault();
        onNavigate(currentIndex + 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, hasPrev, hasNext, onClose, onNavigate]);

  // Load File -> ObjectURL and revoke previous/unmounted URLs cleanly
  useEffect(() => {
    if (!item) return;

    let cancelled = false;
    let activeUrl: string | null = null;
    setLoading(true);
    setError(null);
    setBlobUrl(null);

    const folder = folders.find((f) => f.id === item.folderId);
    if (!folder) {
      setLoading(false);
      setError(tr('error.folderNotFound', { name: item.folderName }));
      return;
    }

    createIndexedFileObjectUrl(folder.handle, item.relativePath, language)
      .then((url) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        activeUrl = url;
        setBlobUrl(url);
        setLoading(false);
        onPermissionChange();
      })
      .catch((err) => {
        if (cancelled) return;
        setLoading(false);
        setError(
          err instanceof Error ? err.message : tr('error.previewLoadFailed')
        );
        onPermissionChange();
      });

    return () => {
      cancelled = true;
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
      }
    };
  }, [item, folders, language, onPermissionChange]);

  if (!item) return null;

  return (
    <div
      className="preview-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="preview-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
        tabIndex={-1}
      >
        <div className="preview-toolbar">
          <div className="preview-meta">
            <div className="preview-title-row">
              <h2 className="preview-title" title={item.title}>
                {item.title}
              </h2>
              <span className="preview-index">
                {currentIndex + 1} / {items.length}
              </span>
            </div>
            <div className="preview-sub-row">
              <span className="preview-path" title={item.relativePath}>
                {item.relativePath}
              </span>
              <span className="preview-size">
                {formatFileSize(item.size, language)}
              </span>
            </div>
          </div>

          <div className="preview-actions">
            <button
              type="button"
              className="btn btn-sm"
              disabled={!hasPrev}
              onClick={() => onNavigate(currentIndex - 1)}
              title={tr('library.previewPrevTitle')}
            >
              {tr('library.previewPrev')}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!hasNext}
              onClick={() => onNavigate(currentIndex + 1)}
              title={tr('library.previewNextTitle')}
            >
              {tr('library.previewNext')}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onOpenInNewTab(item)}
            >
              {tr('library.previewNewTab')}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onClose}
              title={tr('library.previewCloseTitle')}
            >
              {tr('common.close')}
            </button>
          </div>
        </div>

        <div className="preview-sandbox-hint">
          {tr('library.previewSandboxHint')}
        </div>

        <div className="preview-body">
          {loading && <div className="preview-state">{tr('library.previewLoading')}</div>}
          {!loading && error && (
            <div className="preview-state preview-state-error">
              <p>{error}</p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onOpenInNewTab(item)}
              >
                {tr('library.previewRetryNewTab')}
              </button>
            </div>
          )}
          {!loading && !error && blobUrl && (
            <iframe
              key={blobUrl}
              src={blobUrl}
              title={item.title}
              className="preview-iframe"
              sandbox="allow-scripts allow-modals allow-popups allow-forms"
            />
          )}
        </div>
      </div>
    </div>
  );
}
