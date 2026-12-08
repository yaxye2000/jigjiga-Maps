import { useI18n } from '../lib/LanguageContext';
import type { Lang } from '../lib/i18n';

type Props = {
  menuOpen: boolean;
  onToggleMenu: () => void;
  onHelp: () => void;
};

export function AppHeader({ menuOpen, onToggleMenu, onHelp }: Props) {
  const { lang, setLang, t } = useI18n();

  return (
    <header className="jm-header">
      <div className="jm-brand">
        <div className="jm-logo" aria-hidden>
          ⌖
        </div>
        <div className="jm-brand-text">
          <strong>Jigjiga Maps</strong>
          <span>{t('brandSubtitle')}</span>
        </div>
      </div>

      <div className="jm-header-actions">
        <label className="jm-lang">
          <span className="sr-only">{t('language')}</span>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
            aria-label={t('language')}
          >
            <option value="en">English</option>
            <option value="fr">Français</option>
          </select>
        </label>
        <button
          type="button"
          className="jm-icon-btn"
          onClick={onHelp}
          title={t('aboutTitle')}
          aria-label={t('help')}
        >
          ?
        </button>
        <button
          type="button"
          className={`jm-icon-btn ${menuOpen ? 'active' : ''}`}
          onClick={onToggleMenu}
          title={t('menu')}
          aria-label={t('menu')}
          aria-expanded={menuOpen}
        >
          ☰
        </button>
      </div>
    </header>
  );
}
