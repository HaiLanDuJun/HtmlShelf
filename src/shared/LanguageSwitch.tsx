import { t, type Language } from './i18n';

interface LanguageSwitchProps {
  language: Language;
  onChange: (language: Language) => void;
  className?: string;
}

export function LanguageSwitch({
  language,
  onChange,
  className = '',
}: LanguageSwitchProps) {
  return (
    <div
      className={`lang-switch ${className}`.trim()}
      role="group"
      aria-label={t(language, 'common.langSwitchAria')}
    >
      <button
        type="button"
        className={`lang-switch-btn ${language === 'zh-CN' ? 'active' : ''}`}
        aria-pressed={language === 'zh-CN'}
        onClick={() => onChange('zh-CN')}
      >
        {t(language, 'common.langZh')}
      </button>
      <button
        type="button"
        className={`lang-switch-btn ${language === 'en' ? 'active' : ''}`}
        aria-pressed={language === 'en'}
        onClick={() => onChange('en')}
      >
        {t(language, 'common.langEn')}
      </button>
    </div>
  );
}
