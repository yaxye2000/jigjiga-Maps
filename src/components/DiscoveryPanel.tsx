import type { AddressRecord } from '../lib/addressModel';
import type { RoadAddress } from '../lib/dudahiddiRoadNames';
import type { PlaceHit } from '../lib/googlePlaces';
import {
  type DestinationRoutes,
  type RouteEndpointInput,
  type RouteOptionId,
  type TravelMode,
} from '../lib/routeTypes';
import { AddressDetails } from './AddressDetails';
import { RoutePanel } from './RoutePanel';
import { SearchBar } from './SearchBar';

export type PanelMode = 'discover' | 'details' | 'directions' | 'explore';

type Metrics = {
  parcels: number;
  owners: number;
  blocks: number;
  registries: number;
};

type Props = {
  mode: PanelMode;
  onMode: (m: PanelMode) => void;
  collapsed: boolean;
  onCollapsed: (v: boolean) => void;
  addresses: AddressRecord[];
  namedRoads: RoadAddress[];
  searchReady: boolean;
  selected: AddressRecord | null;
  metrics: Metrics;
  onSelectParcel: (a: AddressRecord) => void;
  /** Map focus while staying on Directions (do not open Search details). */
  onFocusRouteParcel?: (a: AddressRecord) => void;
  onSelectRoad: (r: RoadAddress) => void;
  onSelectPlace?: (p: PlaceHit) => void;
  onClearSelection: () => void;
  onOpenDirections: () => void;
  routes: DestinationRoutes | null;
  activeRouteId: RouteOptionId;
  onActiveRouteId: (id: RouteOptionId) => void;
  routeError: string | null;
  routeLoading: boolean;
  placesEnabled?: boolean;
  onCompute: (
    from: RouteEndpointInput,
    to: RouteEndpointInput,
    mode: TravelMode,
  ) => void;
  onClearRoute: () => void;
  onShareRoute?: () => void;
  recent: AddressRecord[];
};

export function DiscoveryPanel({
  mode,
  onMode,
  collapsed,
  onCollapsed,
  addresses,
  namedRoads,
  searchReady,
  selected,
  metrics,
  onSelectParcel,
  onFocusRouteParcel,
  onSelectRoad,
  onSelectPlace,
  onClearSelection,
  onOpenDirections,
  routes,
  activeRouteId,
  onActiveRouteId,
  routeError,
  routeLoading,
  placesEnabled = false,
  onCompute,
  onClearRoute,
  onShareRoute,
  recent,
}: Props) {
  return (
    <aside
      className={`jm-panel ${collapsed ? 'collapsed' : ''} ${mode === 'details' ? 'is-details' : ''}`}
      aria-label="Search and discovery"
    >
      <div className="jm-panel-top">
        {mode === 'details' ? (
          <div className="jm-panel-backrow">
            <button
              type="button"
              className="jm-panel-back"
              onClick={() => {
                onClearSelection();
                onMode('discover');
              }}
            >
              ← Search
            </button>
            <span className="jm-panel-back-label">Parcel record</span>
          </div>
        ) : (
          <div className="jm-panel-tabs" role="tablist">
            {(
              [
                ['discover', 'Search'],
                ['directions', 'Directions'],
                ['explore', 'Explore'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                className={mode === id ? 'active' : ''}
                onClick={() => onMode(id)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          className="jm-panel-collapse"
          onClick={() => onCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expand panel' : 'Collapse panel'}
          title={collapsed ? 'Expand' : 'Collapse'}
        >
          {collapsed ? '›' : '‹'}
        </button>
      </div>

      {!collapsed && (
        <div className={`jm-panel-body ${mode === 'details' ? 'is-details' : ''}`}>
          {mode === 'discover' && (
            <>
              <SearchBar
                addresses={addresses}
                namedRoads={namedRoads}
                searchReady={searchReady}
                placesEnabled={placesEnabled}
                onSelectParcel={onSelectParcel}
                onSelectRoad={onSelectRoad}
                onSelectPlace={onSelectPlace}
              />
              <div className="jm-shortcuts">
                <button
                  type="button"
                  className="jm-shortcut"
                  onClick={onOpenDirections}
                >
                  <strong>Directions</strong>
                  <span>Route between parcels or places</span>
                </button>
                <button
                  type="button"
                  className="jm-shortcut"
                  onClick={() => onMode('explore')}
                >
                  <strong>Explore</strong>
                  <span>Districts & registry</span>
                </button>
                <button
                  type="button"
                  className="jm-shortcut muted"
                  disabled
                  title="Facility search needs a connected public POI source"
                >
                  <strong>Nearby</strong>
                  <span>Facilities — not connected</span>
                </button>
              </div>
              {recent.length > 0 && (
                <div className="jm-recent">
                  <p className="jm-kicker">Recent</p>
                  <ul>
                    {recent.map((a) => (
                      <li key={a.id}>
                        <button type="button" onClick={() => onSelectParcel(a)}>
                          <strong>{a.upi}</strong>
                          <span>
                            {a.blockNo || a.commune}
                            {a.fileNo ? ` · File ${a.fileNo}` : ''}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {mode === 'details' && selected && (
            <AddressDetails
              address={selected}
              onDirections={onOpenDirections}
              onZoom={() => onSelectParcel(selected)}
              onClose={() => {
                onClearSelection();
                onMode('discover');
              }}
            />
          )}

          {mode === 'directions' && (
            <div className="jm-directions">
              <RoutePanel
                addresses={addresses}
                selectedId={selected?.id ?? null}
                routes={routes}
                activeRouteId={activeRouteId}
                onActiveRouteId={onActiveRouteId}
                routeError={routeError}
                routeLoading={routeLoading}
                placesEnabled={placesEnabled}
                onCompute={onCompute}
                onClear={onClearRoute}
                onFocusParcel={onFocusRouteParcel ?? onSelectParcel}
                onShareRoute={onShareRoute}
              />
            </div>
          )}

          {mode === 'explore' && (
            <div className="jm-explore">
              <p className="jm-kicker">Registry overview</p>
              <h3>City coverage</h3>
              <p className="muted small">
                Live CIVIS matched parcels and planning layers currently loaded
                in this workspace.
              </p>
              <div className="jm-metric-grid">
                <div>
                  <strong>{metrics.parcels.toLocaleString()}</strong>
                  <span>Parcels</span>
                </div>
                <div>
                  <strong>{metrics.owners.toLocaleString()}</strong>
                  <span>Owners on file</span>
                </div>
                <div>
                  <strong>{metrics.blocks.toLocaleString()}</strong>
                  <span>Blocks</span>
                </div>
                <div>
                  <strong>{metrics.registries}</strong>
                  <span>Registries</span>
                </div>
              </div>
              <p className="jm-note">
                Nearby public facilities (hospitals, schools, markets) appear
                here when a municipal POI feed is connected. No invented places
                are shown.
              </p>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
