import { DISTRICTS } from '../lib/districts';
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
  if (!open) return null;

  return (
    <div className="jm-layers" role="dialog" aria-label="Map layers">
      <div className="jm-layers-head">
        <div>
          <p className="jm-kicker">Map</p>
          <h3>Layers & basemap</h3>
        </div>
        <button
          type="button"
          className="jm-icon-btn"
          onClick={onClose}
          aria-label="Close layers"
        >
          ×
        </button>
      </div>

      <section>
        <h4>Basemap</h4>
        <div className="jm-basemap-grid">
          <button
            type="button"
            className={`jm-basemap-card ${basemap === 'satellite' ? 'active' : ''}`}
            onClick={() => onBasemap('satellite')}
          >
            <span className="preview sat" />
            Satellite
          </button>
          <button
            type="button"
            className={`jm-basemap-card ${basemap === 'streets' ? 'active' : ''}`}
            onClick={() => onBasemap('streets')}
          >
            <span className="preview street" />
            Street map
          </button>
        </div>
      </section>

      <section>
        <h4>Overlays</h4>
        {(
          [
            ['parcels', 'Parcel boundaries'],
            ['streets', 'Roads'],
            ['landuse', 'Land use outlines'],
            ['blocks', 'Blocks'],
            ['districts', 'Administrative boundaries'],
          ] as const
        ).map(([key, label]) => (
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
        <h4>Jump to district</h4>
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
