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
  const showSheet =
    !collapsed &&
    (mode === 'details' || mode === 'directions' || mode === 'explore');

  return (
    <div className="jm-topstack" aria-label="Search and discovery">
      <div className="jm-topsearch">
        <SearchBar
          addresses={addresses}
          namedRoads={namedRoads}
          searchReady={searchReady}
          placesEnabled={placesEnabled}
          recent={recent}
          directionsActive={mode === 'directions'}
          onSelectParcel={onSelectParcel}
          onSelectRoad={onSelectRoad}
          onSelectPlace={onSelectPlace}
          onDirections={onOpenDirections}
        />
      </div>

      {showSheet && (
        <aside
          className={`jm-sheet ${mode === 'details' ? 'is-details' : ''}`}
          aria-label={
            mode === 'details'
              ? 'Parcel record'
              : mode === 'directions'
                ? 'Directions'
                : 'Explore'
          }
        >
          <div className="jm-sheet-top">
            {mode === 'details' ? (
              <div className="jm-sheet-title-row">
                <button
                  type="button"
                  className="jm-sheet-back"
                  onClick={() => {
                    onClearSelection();
                    onMode('discover');
                  }}
                >
                  ← Back
                </button>
                <span className="jm-sheet-label">Parcel</span>
              </div>
            ) : mode === 'directions' ? (
              <div className="jm-sheet-title-row">
                <strong className="jm-sheet-heading">Directions</strong>
                <button
                  type="button"
                  className="jm-sheet-back"
                  onClick={() => {
                    onMode(selected ? 'details' : 'discover');
                  }}
                >
                  Close
                </button>
              </div>
            ) : (
              <div className="jm-sheet-title-row">
                <strong className="jm-sheet-heading">Explore</strong>
                <button
                  type="button"
                  className="jm-sheet-back"
                  onClick={() => onMode('discover')}
                >
                  Close
                </button>
              </div>
            )}
            <button
              type="button"
              className="jm-sheet-collapse"
              onClick={() => onCollapsed(true)}
              aria-label="Minimize panel"
              title="Minimize"
            >
              ▬
            </button>
          </div>

          <div className={`jm-sheet-body ${mode === 'details' ? 'is-details' : ''}`}>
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
                  Nearby public facilities appear here when a municipal POI feed
                  is connected.
                </p>
              </div>
            )}
          </div>
        </aside>
      )}

      {collapsed && mode !== 'discover' && (
        <button
          type="button"
          className="jm-sheet-restore"
          onClick={() => onCollapsed(false)}
        >
          {mode === 'directions'
            ? 'Show directions'
            : mode === 'details'
              ? 'Show parcel'
              : 'Show panel'}
        </button>
      )}
    </div>
  );
}
