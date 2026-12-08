import { useEffect, useRef } from 'react';
import { Map, useMap } from '@vis.gl/react-google-maps';
import type { AddressRecord } from '../lib/addressModel';
import { jigjigaDefaultCenter } from '../lib/adindan';
import {
  activeRouteOption,
  type DestinationRoutes,
  type RouteOption,
  type RouteOptionId,
} from '../lib/routeTypes';
import { styleForLandUse } from '../lib/landuseStyle';
import type { BasemapId, LayerToggles } from './ControlsPanel';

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
  /** Active option for fitBounds convenience (optional). */
  routeResult?: RouteOption | null;
  onSelectParcelId: (id: string) => void;
  onMapReady: (map: google.maps.Map) => void;
};

function styleParcels(feature: google.maps.Data.Feature): google.maps.Data.StyleOptions {
  const upi = String(feature.getProperty('upi') ?? '');
  const selected = feature.getProperty('_selected') === true;
  // Match original CIVIS imagery symbology (blue parcels)
  return {
    fillColor: selected ? '#3b82f6' : '#2563eb',
    fillOpacity: selected ? 0.75 : 0.55,
    strokeColor: selected ? '#1e3a8a' : '#1d4ed8',
    strokeWeight: selected ? 2.6 : 1.2,
    clickable: true,
    zIndex: selected ? 3 : 1,
    cursor: upi ? 'pointer' : 'default',
  };
}

function MapController({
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
  onMapReady,
}: Props) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(basemap === 'streets' ? 'roadmap' : 'satellite');
  }, [map, basemap]);
  const parcelLayer = useRef<google.maps.Data | null>(null);
  const roadLayer = useRef<google.maps.Data | null>(null);
  const landuseLayer = useRef<google.maps.Data | null>(null);
  const blockLayer = useRef<google.maps.Data | null>(null);
  const districtLayer = useRef<google.maps.Data | null>(null);
  const routeLines = useRef<google.maps.Polyline[]>([]);
  const routeMarkers = useRef<google.maps.Marker[]>([]);
  const readySent = useRef(false);
  const lastFly = useRef<number>(-1);

  useEffect(() => {
    if (!map || readySent.current) return;
    readySent.current = true;
    onMapReady(map);
  }, [map, onMapReady]);

  // Parcel layer
  useEffect(() => {
    if (!map) return;
    if (parcelLayer.current) {
      parcelLayer.current.setMap(null);
      parcelLayer.current = null;
    }
    const layer = new google.maps.Data();
    if (layers.parcels) layer.setMap(map);
    layer.addGeoJson(digitizedFC);
    // Stamp upi from parallel address index via OBJECTID when present
    layer.forEach((f) => {
      const oid = f.getProperty('OBJECTID') ?? f.getProperty('RECORD_ID');
      if (oid != null) {
        f.setProperty('upi', `DH-${String(oid).padStart(5, '0')}`);
      }
    });
    layer.setStyle(styleParcels);
    layer.addListener('click', (e: google.maps.Data.MouseEvent) => {
      const upi = String(e.feature.getProperty('upi') ?? '');
      if (upi) onSelectParcelId(upi);
    });
    parcelLayer.current = layer;
    return () => {
      layer.setMap(null);
    };
  }, [map, digitizedFC, onSelectParcelId]);

  useEffect(() => {
    parcelLayer.current?.setMap(layers.parcels && map ? map : null);
  }, [layers.parcels, map]);

  useEffect(() => {
    const layer = parcelLayer.current;
    if (!layer) return;
    layer.forEach((f) => {
      const upi = String(f.getProperty('upi') ?? '');
      f.setProperty('_selected', upi === selectedId);
    });
    layer.setStyle(styleParcels);
  }, [selectedId]);

  // Roads
  useEffect(() => {
    if (!map) return;
    if (roadLayer.current) {
      roadLayer.current.setMap(null);
      roadLayer.current = null;
    }
    const layer = new google.maps.Data();
    if (layers.streets) layer.setMap(map);
    layer.addGeoJson(roadsFC);
    layer.setStyle({
      strokeColor: basemap === 'streets' ? '#0f172a' : '#ffffff',
      strokeOpacity: 0.92,
      strokeWeight: basemap === 'streets' ? 1.4 : 1.25,
      zIndex: 2,
    });
    roadLayer.current = layer;
    return () => layer.setMap(null);
  }, [map, roadsFC, basemap]);

  useEffect(() => {
    roadLayer.current?.setMap(layers.streets && map ? map : null);
  }, [layers.streets, map]);

  // Land use (SP polygons — already WGS84)
  useEffect(() => {
    if (!map) return;
    if (landuseLayer.current) {
      landuseLayer.current.setMap(null);
      landuseLayer.current = null;
    }
    const layer = new google.maps.Data();
    if (layers.landuse) layer.setMap(map);
    layer.addGeoJson(landuseFC);
    layer.setStyle(() => {
      const s = styleForLandUse();
      return {
        fillColor: s.fillColor,
        fillOpacity: 0,
        strokeColor: s.strokeColor,
        strokeOpacity: s.strokeOpacity,
        strokeWeight: s.strokeWeight,
        clickable: false,
        zIndex: 0,
      };
    });
    landuseLayer.current = layer;
    return () => layer.setMap(null);
  }, [map, landuseFC]);

  useEffect(() => {
    landuseLayer.current?.setMap(layers.landuse && map ? map : null);
  }, [layers.landuse, map]);

  // Blocks
  useEffect(() => {
    if (!map) return;
    if (blockLayer.current) {
      blockLayer.current.setMap(null);
      blockLayer.current = null;
    }
    const layer = new google.maps.Data();
    if (layers.blocks) layer.setMap(map);
    layer.addGeoJson(blocksFC);
    layer.setStyle({
      fillOpacity: 0,
      strokeColor: '#a78bfa',
      strokeOpacity: 0.7,
      strokeWeight: 1,
      zIndex: 1,
    });
    blockLayer.current = layer;
    return () => layer.setMap(null);
  }, [map, blocksFC]);

  useEffect(() => {
    blockLayer.current?.setMap(layers.blocks && map ? map : null);
  }, [layers.blocks, map]);

  // Districts
  useEffect(() => {
    if (!map) return;
    if (districtLayer.current) {
      districtLayer.current.setMap(null);
      districtLayer.current = null;
    }
    const layer = new google.maps.Data();
    if (layers.districts) layer.setMap(map);
    layer.addGeoJson(districtsFC);
    layer.setStyle({
      fillOpacity: 0,
      strokeColor: '#f97316',
      strokeOpacity: 0.9,
      strokeWeight: 2,
      zIndex: 4,
    });
    districtLayer.current = layer;
    return () => layer.setMap(null);
  }, [map, districtsFC]);

  useEffect(() => {
    districtLayer.current?.setMap(layers.districts && map ? map : null);
  }, [layers.districts, map]);

  // Fly
  useEffect(() => {
    if (!map || !flyTo) return;
    if (flyTo.nonce === lastFly.current) return;
    lastFly.current = flyTo.nonce;
    if (flyTo.kind === 'point') {
      map.panTo({ lat: flyTo.lat, lng: flyTo.lng });
      map.setZoom(flyTo.zoom ?? 19);
    } else {
      map.fitBounds(
        new google.maps.LatLngBounds(flyTo.sw, flyTo.ne),
        48,
      );
    }
  }, [map, flyTo]);

  // Route polylines: ghosts + active + origin/destination markers
  useEffect(() => {
    if (!map) return;
    for (const line of routeLines.current) line.setMap(null);
    routeLines.current = [];
    for (const m of routeMarkers.current) m.setMap(null);
    routeMarkers.current = [];

    const active = activeRouteOption(routes, activeRouteId);
    if (!routes?.options.length || !active) return;

    for (const opt of routes.options) {
      const isActive = opt.id === active.id;
      const line = new google.maps.Polyline({
        path: opt.path,
        geodesic: true,
        strokeColor: isActive ? '#1d4ed8' : '#94a3b8',
        strokeOpacity: isActive ? 0.98 : 0.45,
        strokeWeight: isActive ? 6 : 2.5,
        map,
        zIndex: isActive ? 12 : 9,
      });
      routeLines.current.push(line);
    }

    const pin = (pos: { lat: number; lng: number }, fill: string, title: string) => {
      const marker = new google.maps.Marker({
        position: pos,
        map,
        title,
        zIndex: 20,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 9,
          fillColor: fill,
          fillOpacity: 0.95,
          strokeColor: '#ffffff',
          strokeWeight: 2,
        },
      });
      routeMarkers.current.push(marker);
    };
    if (routes.from) {
      const marker = new google.maps.Marker({
        position: routes.from,
        map,
        title: 'Origin (From)',
        zIndex: 20,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 9,
          fillColor: '#ffffff',
          fillOpacity: 1,
          strokeColor: '#0f172a',
          strokeWeight: 2,
        },
      });
      routeMarkers.current.push(marker);
    }
    if (routes.to) pin(routes.to, '#dc2626', 'Destination (To)');

    const bounds = new google.maps.LatLngBounds();
    for (const p of active.path) bounds.extend(p);
    map.fitBounds(bounds, 64);

    return () => {
      for (const line of routeLines.current) line.setMap(null);
      routeLines.current = [];
      for (const m of routeMarkers.current) m.setMap(null);
      routeMarkers.current = [];
    };
  }, [map, routes, activeRouteId]);

  return null;
}

export function GoogleMapView(props: Props) {
  const center = jigjigaDefaultCenter();
  return (
    <Map
      className="google-map"
      defaultCenter={center}
      defaultZoom={16}
      mapTypeId={props.basemap === 'streets' ? 'roadmap' : 'satellite'}
      gestureHandling="greedy"
      disableDefaultUI={false}
      mapTypeControl
      mapTypeControlOptions={{
        mapTypeIds: ['satellite', 'hybrid', 'roadmap'],
      }}
      streetViewControl={false}
      fullscreenControl
      rotateControl
      scaleControl
      clickableIcons={false}
      minZoom={11}
      maxZoom={21}
    >
      <MapController {...props} />
    </Map>
  );
}

/** Helper for selecting address by upi from registry list */
export function findAddressByUpi(
  addresses: AddressRecord[],
  upi: string,
): AddressRecord | undefined {
  return addresses.find((a) => a.id === upi || a.upi === upi);
}
