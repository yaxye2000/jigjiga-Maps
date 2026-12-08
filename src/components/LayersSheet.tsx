import { DISTRICTS } from '../lib/districts';
import { useI18n } from '../lib/LanguageContext';
import { districtBoundsToWgs84 } from '../lib/reproject';
import type { BasemapId, LayerToggles } from './ControlsPanel';

type Props = {
  open: boolean;
  onClose: () => void;
  layers: LayerToggles;
  onLayers: (next: LayerToggles) => void;
  basemap: BasemapId;
  onBasemap: (next: BasemapId) => void;
  onDistrict: (id: string) => void;
};

export function LayersSheet({
  open,
  onClose,
  layers,
  onLayers,
  basemap,
  onBasemap,
  onDistrict,
}: Props) {
  const { t } = useI18n();
  if (!open) return null;

  const overlayLabels = [
    ['parcels', t('layerParcels')],
    ['streets', t('layerRoads')],
    ['landuse', t('layerLanduse')],
    ['blocks', t('layerBlocks')],
    ['districts', t('layerDistricts')],
  ] as const;

  return (
    <div className="jm-layers" role="dialog" aria-label={t('mapLayers')}>
      <div className="jm-layers-head">
        <div>
          <p className="jm-kicker">{t('layersKicker')}</p>
          <h3>{t('layersTitle')}</h3>
        </div>
        <button
          type="button"
          className="jm-icon-btn"
          onClick={onClose}
          aria-label={t('closeLayers')}
        >
          ×
        </button>
      </div>

      <section>
        <h4>{t('basemap')}</h4>
        <div className="jm-basemap-grid">
          <button
            type="button"
            className={`jm-basemap-card ${basemap === 'satellite' ? 'active' : ''}`}
            onClick={() => onBasemap('satellite')}
          >
            <span className="preview sat" />
            {t('satellite')}
          </button>
          <button
            type="button"
            className={`jm-basemap-card ${basemap === 'streets' ? 'active' : ''}`}
            onClick={() => onBasemap('streets')}
          >
            <span className="preview street" />
            {t('streetMap')}
          </button>
        </div>
      </section>

      <section>
        <h4>{t('overlays')}</h4>
        {overlayLabels.map(([key, label]) => (
          <label key={key} className="jm-switch">
            <span>{label}</span>
            <input
              type="checkbox"
              checked={layers[key]}
              onChange={(e) =>
                onLayers({ ...layers, [key]: e.target.checked })
              }
            />
          </label>
        ))}
      </section>

      <section>
        <h4>{t('jumpDistrict')}</h4>
        <div className="jm-chip-row">
          {DISTRICTS.map((d) => (
            <button
              key={d.id}
              type="button"
              className="jm-chip"
              onClick={() => {
                onDistrict(d.id);
                onClose();
              }}
            >
              {districtBoundsToWgs84(d).label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
