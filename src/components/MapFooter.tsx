import { useI18n } from '../lib/LanguageContext';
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
  const { t } = useI18n();

  return (
    <footer className="jm-map-footer" aria-label="Map footer">
      <div className="jm-map-footer-left">
        <span className="jm-map-footer-credit">
          {basemapLabel
            ? basemapLabel
            : `Map data ©${new Date().getFullYear()}`}
        </span>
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
            {t('directions')}
          </button>
        ) : null}
        {route && onShare ? (
          <button
            type="button"
            className="jm-map-footer-btn jm-map-footer-btn-primary"
            onClick={onShare}
          >
            {t('shareRoute')}
          </button>
        ) : null}
      </div>
    </footer>
  );
}
