import { APIProvider } from '@vis.gl/react-google-maps';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppHeader } from './components/AppHeader';
import { BootScreen } from './components/BootScreen';
import type { BasemapId, LayerToggles } from './components/ControlsPanel';
import {
  DiscoveryPanel,
  type PanelMode,
} from './components/DiscoveryPanel';
import {
  findAddressByUpi,
  GoogleMapView,
} from './components/GoogleMapView';
import { FreeMapView } from './components/FreeMapView';
import { LayersSheet } from './components/LayersSheet';
import { MapFooter } from './components/MapFooter';
import { MapToolbar } from './components/MapToolbar';
import { useGisData } from './hooks/useGisData';
import type { AddressRecord } from './lib/addressModel';
import { DISTRICTS } from './lib/districts';
import type { RoadAddress } from './lib/dudahiddiRoadNames';
import { exportAddressesCsv, exportAddressesGeoJson } from './lib/exportRegistry';
import { computeFreeParcelRoutes } from './lib/freeRoutes';
import type { PlaceHit } from './lib/googlePlaces';
import { computeParcelRoutes } from './lib/googleRoutes';
import { activeNeighborhoods } from './lib/neighborhoodRegistry';
import { getMaxZoomAtLatLng } from './lib/maxZoom';
import { districtBoundsToWgs84 } from './lib/reproject';
import {
  activeRouteOption,
  type DestinationRoutes,
  type RouteEndpointInput,
  type RouteOptionId,
  type TravelMode,
} from './lib/routeTypes';
import {
  parseDirectionsHash,
  shareDirectionsInApp,
} from './lib/shareRoute';

type FlyTo =
  | { kind: 'point'; lat: number; lng: number; zoom?: number; nonce: number }
  | {
      kind: 'bounds';
      sw: { lat: number; lng: number };
      ne: { lat: number; lng: number };
      nonce: number;
    };

const API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim();
const HAS_GOOGLE = Boolean(API_KEY);

export default function App() {
  const { data, error, progress } = useGisData();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [layers, setLayers] = useState<LayerToggles>({
    parcels: true,
    streets: true,
    landuse: true,
    blocks: false,
    districts: false,
  });
  const [basemap, setBasemap] = useState<BasemapId>('satellite');
  const [flyTo, setFlyTo] = useState<FlyTo | null>(null);
  const [destinationRoutes, setDestinationRoutes] =
    useState<DestinationRoutes | null>(null);
  const [activeRouteId, setActiveRouteId] = useState<RouteOptionId>('primary');
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [mapInstance, setMapInstance] = useState<google.maps.Map | null>(null);
  const [panelMode, setPanelMode] = useState<PanelMode>('discover');
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [language, setLanguage] = useState<'en' | 'fr'>('en');
  const [recent, setRecent] = useState<AddressRecord[]>([]);
  const [mobileTab, setMobileTab] = useState<
    'search' | 'directions' | 'layers' | 'explore'
  >('search');

  const matched = data?.digitizedAddresses ?? [];
  const neighborhoods = activeNeighborhoods();

  const selected = useMemo(
    () => matched.find((a) => a.id === selectedId) ?? null,
    [matched, selectedId],
  );

  const metrics = useMemo(() => {
    const withOwner = matched.filter((a) => a.owner).length;
    const blocks = new Set(matched.map((a) => a.blockNo).filter(Boolean)).size;
    return {
      parcels: matched.length,
      owners: withOwner,
      blocks,
      registries: neighborhoods.length,
    };
  }, [matched, neighborhoods.length]);

  const flyToPoint = useCallback((lat: number, lng: number, zoom = 18) => {
    const cap = HAS_GOOGLE ? 21 : 19;
    setFlyTo((prev) => ({
      kind: 'point',
      lat,
      lng,
      zoom: Math.min(zoom, cap),
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  }, []);

  const pushRecent = useCallback((a: AddressRecord) => {
    setRecent((prev) => {
      const next = [a, ...prev.filter((x) => x.id !== a.id)].slice(0, 6);
      return next;
    });
  }, []);

  const zoomToParcel = useCallback(
    (a: AddressRecord) => {
      if (HAS_GOOGLE) {
        void getMaxZoomAtLatLng(a.lat, a.lng).then((maxZoom) => {
          const mapCap = mapInstance?.get('maxZoom') as number | undefined;
          const z = maxZoom ?? 21;
          flyToPoint(a.lat, a.lng, mapCap != null ? Math.min(z, mapCap) : z);
        });
        return;
      }
      flyToPoint(a.lat, a.lng, 19);
    },
    [flyToPoint, mapInstance],
  );

  const onSelectParcel = useCallback(
    (a: AddressRecord) => {
      setSelectedId(a.id);
      setPanelMode('details');
      setPanelCollapsed(false);
      setMobileTab('search');
      pushRecent(a);
      zoomToParcel(a);
    },
    [pushRecent, zoomToParcel],
  );

  /** Zoom/select for Directions From/To — stay on the route panel. */
  const onFocusRouteParcel = useCallback(
    (a: AddressRecord) => {
      setSelectedId(a.id);
      pushRecent(a);
      zoomToParcel(a);
    },
    [pushRecent, zoomToParcel],
  );

  const onSelectRoad = useCallback(
    (r: RoadAddress) => {
      flyToPoint(r.lat, r.lng, 17);
    },
    [flyToPoint],
  );

  const onMapSelectUpi = useCallback(
    (upi: string) => {
      const hit = findAddressByUpi(matched, upi);
      if (hit) onSelectParcel(hit);
    },
    [matched, onSelectParcel],
  );

  const onDistrict = useCallback((id: string) => {
    const d = DISTRICTS.find((x) => x.id === id);
    if (!d) return;
    const b = districtBoundsToWgs84(d);
    setFlyTo((prev) => ({
      kind: 'bounds',
      sw: b.sw,
      ne: b.ne,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  }, []);

  const activeRoute = useMemo(
    () => activeRouteOption(destinationRoutes, activeRouteId),
    [destinationRoutes, activeRouteId],
  );

  const onComputeRoute = useCallback(
    async (
      from: RouteEndpointInput,
      to: RouteEndpointInput,
      mode: TravelMode = 'car',
    ) => {
      if (
        !Number.isFinite(from.lat) ||
        !Number.isFinite(from.lng) ||
        !Number.isFinite(to.lat) ||
        !Number.isFinite(to.lng)
      ) {
        return;
      }
      setRouteLoading(true);
      setRouteError(null);
      try {
        const origin = { lat: from.lat, lng: from.lng };
        const dest = { lat: to.lat, lng: to.lng };
        const result = HAS_GOOGLE
          ? await computeParcelRoutes(origin, dest, mode)
          : await computeFreeParcelRoutes(origin, dest, data?.roadsFC, mode);
        setDestinationRoutes({ ...result, from: origin, to: dest });
        setActiveRouteId('primary');
        setLayers((prev) => (prev.streets ? prev : { ...prev, streets: true }));
        if (!result.onRoadNetwork) {
          setRouteError(
            'Street router unavailable — showing a direct line. Try again or add a Google API key.',
          );
        }
      } catch (e) {
        setDestinationRoutes(null);
        setRouteError(e instanceof Error ? e.message : 'Route request failed');
      } finally {
        setRouteLoading(false);
      }
    },
    [data?.roadsFC],
  );

  const onSelectPlace = useCallback(
    (p: PlaceHit) => {
      void getMaxZoomAtLatLng(p.lat, p.lng).then((maxZoom) => {
        flyToPoint(p.lat, p.lng, maxZoom ?? 18);
      });
    },
    [flyToPoint],
  );

  const [footerShareHint, setFooterShareHint] = useState<string | null>(null);

  const onShareRoute = useCallback(async () => {
    if (!destinationRoutes?.from || !destinationRoutes?.to) return;
    try {
      const result = await shareDirectionsInApp(
        destinationRoutes.from,
        destinationRoutes.to,
        destinationRoutes.travelMode,
      );
      setFooterShareHint(result === 'shared' ? 'Shared' : 'Link copied');
      window.setTimeout(() => setFooterShareHint(null), 2200);
    } catch {
      setFooterShareHint(null);
    }
  }, [destinationRoutes]);

  const sharedDirHandled = useRef(false);
  // Open shared in-app directions links (#dir/...)
  useEffect(() => {
    if (!data?.searchReady || sharedDirHandled.current) return;
    const shared = parseDirectionsHash();
    if (!shared) return;
    sharedDirHandled.current = true;
    setPanelMode('directions');
    setPanelCollapsed(false);
    setMobileTab('directions');
    void onComputeRoute(
      {
        label: 'Shared start',
        lat: shared.from.lat,
        lng: shared.from.lng,
      },
      {
        label: 'Shared end',
        lat: shared.to.lat,
        lng: shared.to.lng,
      },
      shared.mode,
    );
  }, [data?.searchReady, onComputeRoute]);

  const onClearRoute = useCallback(() => {
    setDestinationRoutes(null);
    setActiveRouteId('primary');
    setRouteError(null);
  }, []);

  const onOpenDirections = useCallback(() => {
    setPanelMode('directions');
    setPanelCollapsed(false);
    setMobileTab('directions');
  }, []);

  const zoomBy = useCallback(
    (delta: number) => {
      if (mapInstance) {
        const z = mapInstance.getZoom() ?? 15;
        mapInstance.setZoom(z + delta);
        return;
      }
      // FreeMapView has no map ref in App — reset via district mosaic as soft fallback
      if (selected) flyToPoint(selected.lat, selected.lng, 17 + delta);
    },
    [mapInstance, selected, flyToPoint],
  );

  const onLocate = useCallback(() => {
    if (selected) {
      if (HAS_GOOGLE) {
        void getMaxZoomAtLatLng(selected.lat, selected.lng).then((maxZoom) => {
          flyToPoint(selected.lat, selected.lng, maxZoom ?? 21);
        });
        return;
      }
      flyToPoint(selected.lat, selected.lng, 19);
      return;
    }
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => flyToPoint(pos.coords.latitude, pos.coords.longitude, 16),
      () => {
        const b = districtBoundsToWgs84(DISTRICTS[0]);
        setFlyTo((prev) => ({
          kind: 'bounds',
          sw: b.sw,
          ne: b.ne,
          nonce: (prev?.nonce ?? 0) + 1,
        }));
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }, [selected, flyToPoint]);

  const onResetView = useCallback(() => {
    const west = Math.min(...DISTRICTS.map((d) => d.west));
    const east = Math.max(...DISTRICTS.map((d) => d.east));
    const south = Math.min(...DISTRICTS.map((d) => d.south));
    const north = Math.max(...DISTRICTS.map((d) => d.north));
    const sw = districtBoundsToWgs84({
      id: 'all',
      label: 'Jigjiga',
      west,
      east,
      south,
      north,
    });
    setFlyTo((prev) => ({
      kind: 'bounds',
      sw: sw.sw,
      ne: sw.ne,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  }, []);

  const onFullscreen = useCallback(() => {
    const el = document.documentElement;
    if (!document.fullscreenElement) {
      void el.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  }, []);

  useEffect(() => {
    if (mobileTab === 'layers') setLayersOpen(true);
    if (mobileTab === 'directions') {
      setPanelMode('directions');
      setPanelCollapsed(false);
    }
    if (mobileTab === 'explore') {
      setPanelMode('explore');
      setPanelCollapsed(false);
    }
    if (mobileTab === 'search') {
      setPanelMode(selected ? 'details' : 'discover');
      setPanelCollapsed(false);
    }
  }, [mobileTab, selected]);

  if (error) {
    return <BootScreen pct={0} label="" error={error} />;
  }

  if (!data?.searchReady) {
    return <BootScreen pct={progress.pct} label={progress.label} />;
  }

  const shell = (
    <div className="jm-app">
      <AppHeader
        language={language}
        onLanguage={setLanguage}
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((v) => !v)}
        onHelp={() => setHelpOpen(true)}
      />

      <div className="jm-map-root">
        {HAS_GOOGLE ? (
          <GoogleMapView
            layers={layers}
            basemap={basemap}
            digitizedFC={data.digitizedFC}
            roadsFC={data.roadsFC}
            blocksFC={data.blocksFC}
            landuseFC={data.landuseFC}
            districtsFC={data.districtsFC}
            selectedId={selectedId}
            flyTo={flyTo}
            routes={destinationRoutes}
            activeRouteId={activeRouteId}
            routeResult={activeRoute}
            onSelectParcelId={onMapSelectUpi}
            onMapReady={setMapInstance}
          />
        ) : (
          <FreeMapView
            layers={layers}
            basemap={basemap}
            digitizedFC={data.digitizedFC}
            roadsFC={data.roadsFC}
            blocksFC={data.blocksFC}
            landuseFC={data.landuseFC}
            districtsFC={data.districtsFC}
            selectedId={selectedId}
            flyTo={flyTo}
            routes={destinationRoutes}
            activeRouteId={activeRouteId}
            onSelectParcelId={onMapSelectUpi}
          />
        )}

        <DiscoveryPanel
          mode={panelMode}
          onMode={setPanelMode}
          collapsed={panelCollapsed}
          onCollapsed={setPanelCollapsed}
          addresses={matched}
          namedRoads={data.namedRoads}
          searchReady={data.searchReady}
          selected={selected}
          metrics={metrics}
          onSelectParcel={onSelectParcel}
          onFocusRouteParcel={onFocusRouteParcel}
          onSelectRoad={onSelectRoad}
          onSelectPlace={HAS_GOOGLE ? onSelectPlace : undefined}
          onClearSelection={() => setSelectedId(null)}
          onOpenDirections={onOpenDirections}
          routes={destinationRoutes}
          activeRouteId={activeRouteId}
          onActiveRouteId={setActiveRouteId}
          routeError={routeError}
          routeLoading={routeLoading}
          placesEnabled={HAS_GOOGLE}
          onCompute={onComputeRoute}
          onClearRoute={onClearRoute}
          onShareRoute={HAS_GOOGLE ? onShareRoute : undefined}
          recent={recent}
        />

        <MapToolbar
          onZoomIn={() => zoomBy(1)}
          onZoomOut={() => zoomBy(-1)}
          onLocate={onLocate}
          onLayers={() => setLayersOpen((v) => !v)}
          onReset={onResetView}
          onFullscreen={onFullscreen}
          layersOpen={layersOpen}
        />

        <LayersSheet
          open={layersOpen}
          onClose={() => {
            setLayersOpen(false);
            if (mobileTab === 'layers') setMobileTab('search');
          }}
          layers={layers}
          onLayers={setLayers}
          basemap={basemap}
          onBasemap={setBasemap}
          onDistrict={onDistrict}
        />

        {HAS_GOOGLE ? (
          <MapFooter
            mapCenter={
              selected
                ? { lat: selected.lat, lng: selected.lng }
                : { lat: 9.35, lng: 42.8 }
            }
            route={
              destinationRoutes?.from && destinationRoutes?.to
                ? {
                    origin: destinationRoutes.from,
                    destination: destinationRoutes.to,
                    mode: destinationRoutes.travelMode,
                  }
                : null
            }
            onDirections={onOpenDirections}
            onShare={
              destinationRoutes?.from && destinationRoutes?.to
                ? () => void onShareRoute()
                : undefined
            }
            shareHint={footerShareHint}
            basemapLabel={
              basemap === 'streets'
                ? 'Streets · CIVIS parcels'
                : 'Satellite · CIVIS parcels'
            }
          />
        ) : (
          <div className="jm-map-credit">
            {basemap === 'streets'
              ? 'OpenStreetMap · CIVIS parcels'
              : 'Esri/Maxar · CIVIS parcels'}
          </div>
        )}

        <nav className="jm-mobile-nav" aria-label="Primary">
          {(
            [
              ['search', 'Search'],
              ['directions', 'Route'],
              ['layers', 'Layers'],
              ['explore', 'Explore'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={mobileTab === id ? 'active' : ''}
              onClick={() => setMobileTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      {menuOpen && (
        <div className="jm-menu" role="dialog" aria-label="Menu">
          <div className="jm-menu-card">
            <div className="jm-layers-head">
              <h3>Workspace</h3>
              <button
                type="button"
                className="jm-icon-btn"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
              >
                ×
              </button>
            </div>
            <button
              type="button"
              className="jm-menu-item"
              onClick={() => {
                setPanelMode('explore');
                setMenuOpen(false);
              }}
            >
              Registry overview
            </button>
            <button
              type="button"
              className="jm-menu-item"
              onClick={() => {
                exportAddressesCsv(matched);
                setMenuOpen(false);
              }}
            >
              Export CSV
            </button>
            <button
              type="button"
              className="jm-menu-item"
              onClick={() => {
                exportAddressesGeoJson(matched, data.digitizedFC);
                setMenuOpen(false);
              }}
            >
              Export GeoJSON
            </button>
            <p className="muted small">
              Source CRS EPSG:20138 · display WGS84 ·{' '}
              {neighborhoods.map((n) => n.label).join(', ')}
            </p>
          </div>
        </div>
      )}

      {helpOpen && (
        <div className="jm-menu" role="dialog" aria-label="Help">
          <div className="jm-menu-card">
            <div className="jm-layers-head">
              <h3>About Jigjiga Maps</h3>
              <button
                type="button"
                className="jm-icon-btn"
                onClick={() => setHelpOpen(false)}
                aria-label="Close help"
              >
                ×
              </button>
            </div>
            <p className="muted small">
              Official city addressing workspace for searching CIVIS parcels,
              viewing planning land use, and routing between real registry
              locations. Map imagery and routes use your configured providers;
              parcel identities come from the municipal registry.
            </p>
          </div>
        </div>
      )}
    </div>
  );

  if (!HAS_GOOGLE || !API_KEY) {
    return shell;
  }

  return (
    <APIProvider apiKey={API_KEY} libraries={['routes', 'places']}>
      {shell}
    </APIProvider>
  );
}
