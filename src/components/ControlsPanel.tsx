import { DISTRICTS } from '../lib/districts';
import { districtBoundsToWgs84 } from '../lib/reproject';

export type LayerToggles = {
  parcels: boolean;
  streets: boolean;
  landuse: boolean;
  blocks: boolean;
  districts: boolean;
};

/** Base map under CIVIS overlays. */
export type BasemapId = 'satellite' | 'streets';

type Props = {
  layers: LayerToggles;
  onLayers: (next: LayerToggles) => void;
  basemap: BasemapId;
  onBasemap: (next: BasemapId) => void;
  onDistrict: (id: string) => void;
  onExportCsv: () => void;
  onExportGeoJson: () => void;
  onProbeMaxZoom: () => void;
  maxZoomNote: string | null;
  maxZoomBusy: boolean;
};

export function ControlsPanel({
  layers,
  onLayers,
  basemap,
  onBasemap,
  onDistrict,
  onExportCsv,
  onExportGeoJson,
  onProbeMaxZoom,
  maxZoomNote,
  maxZoomBusy,
}: Props) {
  return (
    <aside className="panel controls">
      <header>
        <p className="panel-kicker">Map tools</p>
        <h2>Planning office</h2>
        <p className="panel-lead">
          Basemap, districts, layers, and registry export.
        </p>
      </header>

      <section>
        <h3>Base map</h3>
        <div className="segment" role="group" aria-label="Base map">
          <button
            type="button"
            className={basemap === 'satellite' ? 'active' : ''}
            onClick={() => onBasemap('satellite')}
          >
            Satellite
          </button>
          <button
            type="button"
            className={basemap === 'streets' ? 'active' : ''}
            onClick={() => onBasemap('streets')}
          >
            Street map
          </button>
        </div>
      </section>

      <section>
        <h3>Jump to district</h3>
        <div className="chip-row">
          {DISTRICTS.map((d) => (
            <button
              key={d.id}
              type="button"
              className="chip"
              onClick={() => onDistrict(d.id)}
            >
              {districtBoundsToWgs84(d).label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3>Layers</h3>
        {(
          [
            ['parcels', 'Matched parcels'],
            ['streets', 'Roads & centerlines'],
            ['landuse', 'Land use (SP)'],
            ['blocks', 'Urban blocks'],
            ['districts', 'District outlines'],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="check">
            <input
              type="checkbox"
              checked={layers[key]}
              onChange={(e) =>
                onLayers({ ...layers, [key]: e.target.checked })
              }
            />
            {label}
          </label>
        ))}
        <ul className="legend">
          <li>
            <i className="swatch parcel" /> Matched parcels
          </li>
          <li>
            <i className="swatch road" /> Road centerlines
          </li>
          <li>
            <i className="swatch landuse" /> Land use (hollow)
          </li>
          <li>
            <i className="swatch district" /> District outline
          </li>
        </ul>
      </section>

      <section>
        <h3>Export</h3>
        <div className="stack-btns">
          <button type="button" className="btn ghost" onClick={onExportCsv}>
            Download CSV
          </button>
          <button type="button" className="btn ghost" onClick={onExportGeoJson}>
            Download GeoJSON
          </button>
        </div>
        <p className="muted small" style={{ marginTop: '0.45rem' }}>
          Source CRS EPSG:20138 · display WGS84
        </p>
      </section>

      <section>
        <h3>Imagery check</h3>
        <button
          type="button"
          className="btn ghost"
          disabled={maxZoomBusy}
          onClick={onProbeMaxZoom}
        >
          {maxZoomBusy ? 'Probing MaxZoom…' : 'Probe Google MaxZoom'}
        </button>
        {maxZoomNote && <p className="muted small maxzoom-note">{maxZoomNote}</p>}
      </section>
    </aside>
  );
}
