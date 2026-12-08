import { useI18n } from '../lib/LanguageContext';

type Props = {
  pct: number;
  label: string;
  error?: string | null;
};

export function BootScreen({ pct, label, error }: Props) {
  const { t } = useI18n();

  return (
    <div className="boot">
      <div className="boot-card">
        <p className="boot-kicker">{t('bootKicker')}</p>
        <h1>Jigjiga Maps</h1>
        <p className="boot-sub">{t('bootSub')}</p>
        {error ? (
          <p className="boot-error">{error}</p>
        ) : (
          <>
            <div className="boot-bar">
              <div
                className="boot-bar-fill"
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
            <p className="boot-label">
              {pct}% · {label}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
