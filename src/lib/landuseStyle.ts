/**
 * Planning land-use outlines (JIGJIGA_SP_LANDUSE_1) — hollow, no fill colors.
 */

export type LandUseStyle = {
  fillColor: string;
  strokeColor: string;
  fillOpacity: number;
  strokeOpacity: number;
  strokeWeight: number;
};

/** Single hollow outline style for all land-use polygons. */
export const LANDUSE_HOLLOW: LandUseStyle = {
  fillColor: '#000000',
  strokeColor: '#2563eb',
  fillOpacity: 0,
  strokeOpacity: 0.95,
  strokeWeight: 1.25,
};

export function styleForLandUse(
  _props?: Record<string, unknown> | null,
): LandUseStyle {
  return LANDUSE_HOLLOW;
}

/** Drop CRS metadata; keep WGS84 geometries as-is for map display. */
export function normalizeLanduseFc(
  fc: GeoJSON.FeatureCollection,
): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: fc.features.filter((f) => Boolean(f?.geometry)),
  };
}
