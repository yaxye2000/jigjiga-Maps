type Props = {
  pct: number;
  label: string;
  error?: string | null;
};

export function BootScreen({ pct, label, error }: Props) {
  return (
    <div className="boot">
      <div className="boot-card">
        <p className="boot-kicker">Official City Addressing Platform</p>
        <h1>Jigjiga Maps</h1>
        <p className="boot-sub">
          Loading the CIVIS registry, city streets, and map workspace…
        </p>
        {error ? (
          <p className="boot-error">{error}</p>
        ) : (
          <>
            <div className="boot-bar">
              <div className="boot-bar-fill" style={{ width: `${Math.min(100, pct)}%` }} />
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
