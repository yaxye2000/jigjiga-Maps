import L from 'leaflet';
import { useEffect, useMemo, useRef } from 'react';
import {
  CircleMarker,
  GeoJSON,
  MapContainer,
  Polyline,
  TileLayer,
  useMap,
} from 'react-leaflet';
import { jigjigaDefaultCenter } from '../lib/adindan';
import { styleForLandUse } from '../lib/landuseStyle';
import {
  activeRouteOption,
  type DestinationRoutes,
  type RouteOption,
  type RouteOptionId,
} from '../lib/routeTypes';
import type { BasemapId, LayerToggles } from './ControlsPanel';
import 'leaflet/dist/leaflet.css';

type FlyTo =
  | { kind: 'point'; lat: number; lng: number; zoom?: number; nonce: number }
  | {
      kind: 'bounds';
      sw: { lat: number; lng: number };
      ne: { lat: number; lng: number };
      nonce: number;
    };

type Props = {
  layers: LayerToggles;
  basemap: BasemapId;
  digitizedFC: GeoJSON.FeatureCollection;
  roadsFC: GeoJSON.FeatureCollection;
  blocksFC: GeoJSON.FeatureCollection;
  landuseFC: GeoJSON.FeatureCollection;
  districtsFC: GeoJSON.FeatureCollection;
  selectedId: string | null;
  flyTo: FlyTo | null;
  routes: DestinationRoutes | null;
  activeRouteId: RouteOptionId;
  onSelectParcelId: (id: string) => void;
};

function MapReady({
  parcelsFC,
}: {
  parcelsFC: GeoJSON.FeatureCollection;
}) {
  const map = useMap();
  const fitted = useRef(false);
  useEffect(() => {
    const refresh = () => map.invalidateSize();
    const t1 = window.setTimeout(refresh, 50);
    const t2 = window.setTimeout(refresh, 400);
    window.addEventListener('resize', refresh);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', refresh);
    };
  }, [map]);

  useEffect(() => {
    if (fitted.current || !parcelsFC.features.length) return;
    fitted.current = true;
    try {
      const layer = L.geoJSON(parcelsFC as GeoJSON.GeoJsonObject);
      const b = layer.getBounds();
      if (b.isValid()) {
        map.fitBounds(b, { padding: [40, 40], maxZoom: 16 });
      }
    } catch {
      /* ignore */
    }
  }, [map, parcelsFC]);

  return null;
}

function FlyController({ flyTo }: { flyTo: FlyTo | null }) {
  const map = useMap();
  useEffect(() => {
    if (!flyTo) return;
    if (flyTo.kind === 'point') {
      const zoom = Math.min(flyTo.zoom ?? 17, 19);
      map.setView([flyTo.lat, flyTo.lng], zoom, { animate: true });
    } else {
      map.fitBounds(
        L.latLngBounds(
          [flyTo.sw.lat, flyTo.sw.lng],
          [flyTo.ne.lat, flyTo.ne.lng],
        ),
        { padding: [48, 48], animate: true, maxZoom: 16 },
      );
    }
  }, [map, flyTo]);
  return null;
}

function RouteFitController({ route }: { route: RouteOption | null }) {
  const map = useMap();
  const lastKey = useRef('');
  useEffect(() => {
    if (!route?.path?.length) return;
    const key = `${route.id}:${route.path.length}:${route.distanceMeters}`;
    if (key === lastKey.current) return;
    lastKey.current = key;
    const b = L.latLngBounds(route.path.map((p) => L.latLng(p.lat, p.lng)));
    map.fitBounds(b, { padding: [56, 56], animate: true, maxZoom: 17 });
  }, [map, route]);
  return null;
}

function upiFromFeature(f: GeoJSON.Feature): string {
  const p = (f.properties ?? {}) as Record<string, unknown>;
  if (p.upi) return String(p.upi);
  const oid = p.OBJECTID ?? p.RECORD_ID;
  if (oid != null) return `DH-${String(oid).padStart(5, '0')}`;
  return '';
}

function ParcelLayer({
  data,
  selectedId,
  onSelectParcelId,
}: {
  data: GeoJSON.FeatureCollection;
  selectedId: string | null;
  onSelectParcelId: (id: string) => void;
}) {
  const layerRef = useRef<L.GeoJSON | null>(null);
  const selectedRef = useRef(selectedId);
  const onSelectRef = useRef(onSelectParcelId);
  selectedRef.current = selectedId;
  onSelectRef.current = onSelectParcelId;

  const styleFor = (feature?: GeoJSON.Feature) => {
    const upi = String(feature?.properties?.upi ?? '');
    const selected = upi === selectedRef.current;
    // Match original CIVIS imagery symbology (blue parcels)
    return {
      color: selected ? '#1e3a8a' : '#1d4ed8',
      weight: selected ? 2.6 : 1.2,
      opacity: 1,
      fillColor: selected ? '#3b82f6' : '#2563eb',
      fillOpacity: selected ? 0.75 : 0.55,
    };
  };

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.setStyle((feature) => styleFor(feature as GeoJSON.Feature));
  }, [selectedId]);

  return (
    <GeoJSON
      ref={(instance) => {
        layerRef.current = instance as unknown as L.GeoJSON | null;
      }}
      data={data}
      style={(feature) => styleFor(feature)}
      onEachFeature={(feature, layer) => {
        const upi = String(feature.properties?.upi ?? '');
        if (!upi) return;
        layer.on('click', () => onSelectRef.current(upi));
      }}
    />
  );
}

/**
 * Free live satellite tiles (Esri / Maxar) — not a static photo.
 * Real Google Satellite requires VITE_GOOGLE_MAPS_API_KEY (free trial).
 */
export function FreeMapView({
  layers,
  basemap,
  digitizedFC,
  roadsFC,
  blocksFC,
  landuseFC,
  districtsFC,
  selectedId,
  flyTo,
  routes,
  activeRouteId,
  onSelectParcelId,
}: Props) {
  const center = jigjigaDefaultCenter();
  /* Small padding keeps the hit canvas closer to the map box (large padding stole panel clicks). */
  const canvasRenderer = useMemo(() => L.canvas({ padding: 0.1 }), []);

  const parcelsWithUpi = useMemo(() => {
    return {
      type: 'FeatureCollection' as const,
      features: digitizedFC.features.map((f) => ({
        ...f,
        properties: {
          ...(f.properties ?? {}),
          upi: upiFromFeature(f),
        },
      })),
    };
  }, [digitizedFC]);

  const active = useMemo(
    () => activeRouteOption(routes, activeRouteId),
    [routes, activeRouteId],
  );

  const ghostRoutes = useMemo(
    () => (routes?.options ?? []).filter((o) => o.id !== active?.id),
    [routes, active],
  );

  const streetBasemap = basemap === 'streets';

  return (
    <MapContainer
      className="free-map"
      center={[center.lat, center.lng]}
      zoom={15}
      minZoom={11}
      maxZoom={19}
      scrollWheelZoom
      zoomControl={false}
      renderer={canvasRenderer}
    >
      {streetBasemap ? (
        <TileLayer
          key="basemap-streets"
          attribution="&copy; OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          subdomains={['a', 'b', 'c']}
          maxZoom={19}
          maxNativeZoom={19}
        />
      ) : (
        <>
          <TileLayer
            key="basemap-sat-underlay"
            attribution="&copy; OpenStreetMap"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            subdomains={['a', 'b', 'c']}
            maxZoom={19}
            maxNativeZoom={19}
            opacity={0.35}
          />
          <TileLayer
            key="basemap-sat"
            attribution="Esri, Maxar, Earthstar Geographics"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            maxZoom={19}
            maxNativeZoom={18}
            keepBuffer={4}
            updateWhenIdle={false}
            updateWhenZooming
          />
          <TileLayer
            key="basemap-sat-labels"
            attribution="Esri labels"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
            maxZoom={19}
            maxNativeZoom={18}
            opacity={0.9}
            pane="overlayPane"
          />
        </>
      )}

      <MapReady parcelsFC={parcelsWithUpi} />
      <FlyController flyTo={flyTo} />
      <RouteFitController route={active} />

      {layers.districts && (
        <GeoJSON
          key={`districts-${districtsFC.features.length}`}
          data={districtsFC}
          style={{ color: '#f97316', weight: 2, fillOpacity: 0 }}
        />
      )}

      {layers.landuse && landuseFC.features.length > 0 && (
        <GeoJSON
          key={`landuse-hollow-${landuseFC.features.length}`}
          data={landuseFC}
          style={() => {
            const s = styleForLandUse();
            return {
              color: s.strokeColor,
              weight: s.strokeWeight,
              fillColor: s.fillColor,
              fillOpacity: 0,
              opacity: s.strokeOpacity,
            };
          }}
        />
      )}

      {layers.blocks && (
        <GeoJSON
          key={`blocks-${blocksFC.features.length}`}
          data={blocksFC}
          style={{
            color: '#a78bfa',
            weight: 1,
            fillOpacity: 0,
            opacity: 0.7,
          }}
        />
      )}

      {layers.streets && (
        <GeoJSON
          key={`roads-${roadsFC.features.length}-${basemap}`}
          data={roadsFC}
          style={{
            color: streetBasemap ? '#0f172a' : '#ffffff',
            weight: streetBasemap ? 1.4 : 1.25,
            opacity: 0.92,
          }}
        />
      )}

      {layers.parcels && (
        <ParcelLayer
          data={parcelsWithUpi}
          selectedId={selectedId}
          onSelectParcelId={onSelectParcelId}
        />
      )}

      {ghostRoutes.map((o) => (
        <Polyline
          key={`ghost-${o.id}`}
          positions={o.path.map((p) => [p.lat, p.lng] as [number, number])}
          pathOptions={{
            color: '#94a3b8',
            weight: 2.5,
            opacity: 0.45,
            dashArray: '7 6',
          }}
        />
      ))}
      {active && active.path.length > 1 && (
        <Polyline
          key={`active-${active.id}`}
          positions={active.path.map((p) => [p.lat, p.lng] as [number, number])}
          pathOptions={{ color: '#1d4ed8', weight: 6, opacity: 0.98 }}
        />
      )}

      {/* Origin (From) — white, like original map accents */}
      {routes?.from && (
        <CircleMarker
          center={[routes.from.lat, routes.from.lng]}
          radius={9}
          pathOptions={{
            color: '#1d4ed8',
            weight: 2,
            fillColor: '#ffffff',
            fillOpacity: 1,
          }}
        />
      )}
      {/* Destination (To) — red */}
      {routes?.to && (
        <CircleMarker
          center={[routes.to.lat, routes.to.lng]}
          radius={9}
          pathOptions={{
            color: '#ffffff',
            weight: 2,
            fillColor: '#dc2626',
            fillOpacity: 0.95,
          }}
        />
      )}
    </MapContainer>
  );
}
