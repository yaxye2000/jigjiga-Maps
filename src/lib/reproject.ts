import { adindanToWgs84 } from './adindan';
import type { AddressRecord } from './addressModel';
import type { RoadAddress } from './dudahiddiRoadNames';
import type { DistrictBounds } from './districts';

function reprojectPosition(pos: number[]): number[] {
  if (pos.length < 2) return pos;
  const [lon, lat] = adindanToWgs84(pos[0], pos[1]);
  return [lon, lat, ...pos.slice(2)];
}

function reprojectRing(ring: number[][]): number[][] {
  return ring.map(reprojectPosition);
}

function reprojectGeometry(geom: GeoJSON.Geometry): GeoJSON.Geometry {
  switch (geom.type) {
    case 'Point':
      return { type: 'Point', coordinates: reprojectPosition(geom.coordinates) };
    case 'MultiPoint':
      return { type: 'MultiPoint', coordinates: geom.coordinates.map(reprojectPosition) };
    case 'LineString':
      return { type: 'LineString', coordinates: reprojectRing(geom.coordinates) };
    case 'MultiLineString':
      return {
        type: 'MultiLineString',
        coordinates: geom.coordinates.map(reprojectRing),
      };
    case 'Polygon':
      return { type: 'Polygon', coordinates: geom.coordinates.map(reprojectRing) };
    case 'MultiPolygon':
      return {
        type: 'MultiPolygon',
        coordinates: geom.coordinates.map((poly) => poly.map(reprojectRing)),
      };
    case 'GeometryCollection':
      return {
        type: 'GeometryCollection',
        geometries: geom.geometries.map(reprojectGeometry),
      };
    default:
      return geom;
  }
}

/** Deep-clone FeatureCollection with Adindan metres → WGS84 lon/lat. */
export function reprojectFeatureCollection(
  fc: GeoJSON.FeatureCollection,
): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: fc.features.map((f) => ({
      type: 'Feature' as const,
      id: f.id,
      properties: f.properties ? { ...f.properties } : null,
      geometry: f.geometry ? reprojectGeometry(f.geometry) : null,
      bbox: undefined,
    })) as GeoJSON.Feature[],
  };
}

/** AddressRecord.lng/lat are Adindan easting/northing — convert for Google. */
export function addressToWgs84(a: AddressRecord): AddressRecord {
  const [lng, lat] = adindanToWgs84(a.lng, a.lat);
  return { ...a, lng, lat };
}

export function roadAddressToWgs84(r: RoadAddress): RoadAddress {
  const [lng, lat] = adindanToWgs84(r.lng, r.lat);
  return { ...r, lng, lat };
}

export function districtBoundsToWgs84(d: DistrictBounds): {
  id: string;
  label: string;
  sw: { lat: number; lng: number };
  ne: { lat: number; lng: number };
  center: { lat: number; lng: number };
} {
  const [westLng, southLat] = adindanToWgs84(d.west, d.south);
  const [eastLng, northLat] = adindanToWgs84(d.east, d.north);
  return {
    id: d.id,
    label: d.label,
    sw: { lat: southLat, lng: westLng },
    ne: { lat: northLat, lng: eastLng },
    center: {
      lat: (southLat + northLat) / 2,
      lng: (westLng + eastLng) / 2,
    },
  };
}
