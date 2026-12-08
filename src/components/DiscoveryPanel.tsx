import type { AddressRecord } from '../lib/addressModel';
import type { RoadAddress } from '../lib/dudahiddiRoadNames';
import type { PlaceHit } from '../lib/googlePlaces';
import { useI18n } from '../lib/LanguageContext';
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
  const { t } = useI18n();
  const showSheet =
    !collapsed &&
    (mode === 'details' || mode === 'directions' || mode === 'explore');

  return (
    <div className="jm-topstack" aria-label={t('searchAria')}>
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
              ? t('parcel')
              : mode === 'directions'
                ? t('directions')
                : t('explore')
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
                  {t('back')}
                </button>
                <span className="jm-sheet-label">{t('parcel')}</span>
              </div>
            ) : mode === 'directions' ? (
              <div className="jm-sheet-title-row">
                <strong className="jm-sheet-heading">{t('directions')}</strong>
                <button
                  type="button"
                  className="jm-sheet-back"
                  onClick={() => {
                    onMode(selected ? 'details' : 'discover');
                  }}
                >
                  {t('close')}
                </button>
              </div>
            ) : (
              <div className="jm-sheet-title-row">
                <strong className="jm-sheet-heading">{t('explore')}</strong>
                <button
                  type="button"
                  className="jm-sheet-back"
                  onClick={() => onMode('discover')}
                >
                  {t('close')}
                </button>
              </div>
            )}
            <button
              type="button"
              className="jm-sheet-collapse"
              onClick={() => onCollapsed(true)}
              aria-label={t('minimize')}
              title={t('minimize')}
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
                <p className="jm-kicker">{t('registryOverview')}</p>
                <h3>{t('cityCoverage')}</h3>
                <p className="muted small">{t('exploreLead')}</p>
                <div className="jm-metric-grid">
                  <div>
                    <strong>{metrics.parcels.toLocaleString()}</strong>
                    <span>{t('metricParcels')}</span>
                  </div>
                  <div>
                    <strong>{metrics.owners.toLocaleString()}</strong>
                    <span>{t('metricOwners')}</span>
                  </div>
                  <div>
                    <strong>{metrics.blocks.toLocaleString()}</strong>
                    <span>{t('metricBlocks')}</span>
                  </div>
                  <div>
                    <strong>{metrics.registries}</strong>
                    <span>{t('metricRegistries')}</span>
                  </div>
                </div>
                <p className="jm-note">{t('exploreNote')}</p>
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
            ? t('showDirections')
            : mode === 'details'
              ? t('showParcel')
              : t('showPanel')}
        </button>
      )}
    </div>
  );
}
