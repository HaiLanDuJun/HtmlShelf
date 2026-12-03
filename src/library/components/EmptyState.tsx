import { createTranslator, type Language } from '../../shared/i18n';

interface EmptyStateProps {
  language: Language;
  onAddFolder: () => void;
}

export function EmptyState({ language, onAddFolder }: EmptyStateProps) {
  const tr = createTranslator(language);

  return (
    <section className="empty-state">
      <div className="empty-icon">H</div>
      <h2>{tr('library.emptyHeading')}</h2>
      <p className="empty-lead">{tr('library.emptyLead')}</p>

      <div className="empty-tips">
        <div className="empty-tip-box">
          <h3>{tr('library.emptyTipWhereTitle')}</h3>
          <ul>
            <li>{tr('library.emptyTipWhere1')}</li>
            <li>{tr('library.emptyTipWhere2')}</li>
            <li>{tr('library.emptyTipWhere3')}</li>
          </ul>
        </div>
        <div className="empty-tip-box">
          <h3>{tr('library.emptyTipHowTitle')}</h3>
          <ul>
            <li>{tr('library.emptyTipHow1')}</li>
            <li>{tr('library.emptyTipHow2')}</li>
            <li>{tr('library.emptyTipHow3')}</li>
          </ul>
        </div>
      </div>

      <button type="button" className="btn btn-primary" onClick={onAddFolder}>
        {tr('library.emptyAddFirst')}
      </button>
    </section>
  );
}
