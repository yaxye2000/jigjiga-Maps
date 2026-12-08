type Props = {
  language: 'en' | 'fr';
  onLanguage: (lang: 'en' | 'fr') => void;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onHelp: () => void;
};

export function AppHeader({
  language,
  onLanguage,
  menuOpen,
  onToggleMenu,
  onHelp,
}: Props) {
  return (
    <header className="jm-header">
      <div className="jm-brand">
        <div className="jm-logo" aria-hidden>
          ⌖
        </div>
        <div className="jm-brand-text">
          <strong>Jigjiga Maps</strong>
          <span>Official City Addressing Platform</span>
        </div>
      </div>

      <div className="jm-header-actions">
        <label className="jm-lang">
          <span className="sr-only">Language</span>
          <select
            value={language}
            onChange={(e) => onLanguage(e.target.value as 'en' | 'fr')}
            aria-label="Language"
          >
            <option value="en">English</option>
            <option value="fr">French</option>
          </select>
        </label>
        <button
          type="button"
          className="jm-icon-btn"
          onClick={onHelp}
          title="About Jigjiga Maps"
          aria-label="Help"
        >
          ?
        </button>
        <button
          type="button"
          className={`jm-icon-btn ${menuOpen ? 'active' : ''}`}
          onClick={onToggleMenu}
          title="Menu"
          aria-label="Menu"
          aria-expanded={menuOpen}
        >
          ☰
        </button>
      </div>
    </header>
  );
}
