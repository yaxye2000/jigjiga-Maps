type Props = {
  selectedLabel?: string | null;
};

/** Offline preview when Google API key is not configured yet. */
export function MapPlaceholder({ selectedLabel }: Props) {
  return (
    <div className="map-placeholder">
      <div className="map-placeholder-card">
        <p className="boot-kicker">Preview mode</p>
        <h2>Google map waiting for API key</h2>
        <p>
          The CIVIS registry, search, inspector, layers, and export are live.
          Satellite map and Routes unlock after you add{' '}
          <code>VITE_GOOGLE_MAPS_API_KEY</code> to <code>.env</code> and restart
          the server.
        </p>
        {selectedLabel ? (
          <p className="route-picked">
            Selected parcel: <strong>{selectedLabel}</strong>
          </p>
        ) : (
          <p className="muted">Search or pick a parcel in the panels to inspect it.</p>
        )}
      </div>
    </div>
  );
}
