import type { ParcelLatLng, TravelMode } from '../lib/routeTypes';

type Props = {
  mapCenter?: ParcelLatLng | null;
  route?: {
    origin: ParcelLatLng;
    destination: ParcelLatLng;
    mode: TravelMode;
  } | null;
  onShare?: () => void;
  onDirections?: () => void;
  basemapLabel?: string;
  shareHint?: string | null;
};

export function MapFooter({
  route,
  onShare,
  onDirections,
  basemapLabel,
  shareHint,
}: Props) {
  return (
    <footer className="jm-map-footer" aria-label="Map footer">
      <div className="jm-map-footer-left">
        <span className="jm-map-footer-credit">
          Map data ©{new Date().getFullYear()} Google
          {basemapLabel ? ` · ${basemapLabel}` : ''}
        </span>
        <a
          className="jm-map-footer-link"
          href="https://www.google.com/intl/en_us/help/terms_maps.html"
          target="_blank"
          rel="noreferrer"
        >
          Terms
        </a>
        <a
          className="jm-map-footer-link"
          href="https://policies.google.com/privacy"
          target="_blank"
          rel="noreferrer"
        >
          Privacy
        </a>
        {shareHint ? (
          <span className="jm-map-footer-hint">{shareHint}</span>
        ) : null}
      </div>
      <div className="jm-map-footer-right">
        {onDirections ? (
          <button
            type="button"
            className="jm-map-footer-btn"
            onClick={onDirections}
          >
            Directions
          </button>
        ) : null}
        {route && onShare ? (
          <button
            type="button"
            className="jm-map-footer-btn jm-map-footer-btn-primary"
            onClick={onShare}
          >
            Share route
          </button>
        ) : null}
      </div>
    </footer>
  );
}
