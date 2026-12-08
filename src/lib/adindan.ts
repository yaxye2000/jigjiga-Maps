import proj4 from 'proj4';

/** EPSG:20138 — Adindan / UTM zone 38N (authoritative planning CRS). */
export const EPSG_20138 = 'EPSG:20138';

export const ADINDAN_UTM_38N =
  '+proj=utm +zone=38 +ellps=clrk80 +towgs84=-166,-15,204,0,0,0,0 +units=m +no_defs';

proj4.defs(EPSG_20138, ADINDAN_UTM_38N);

/** Default centre in Adindan metres [easting, northing]. */
export const ADINDAN_DEFAULT_CENTER: [number, number] = [257_000, 1_035_000];

/** [easting, northing] metres → [lon, lat] degrees (WGS84). */
export function adindanToWgs84(easting: number, northing: number): [number, number] {
  const [lon, lat] = proj4(EPSG_20138, 'WGS84', [easting, northing]);
  return [lon, lat];
}

/** [lon, lat] degrees (WGS84) → [easting, northing] metres. */
export function wgs84ToAdindan(lon: number, lat: number): [number, number] {
  const [easting, northing] = proj4('WGS84', EPSG_20138, [lon, lat]);
  return [easting, northing];
}

/** Default map centre as Google { lat, lng }. */
export function jigjigaDefaultCenter(): { lat: number; lng: number } {
  const [lng, lat] = adindanToWgs84(ADINDAN_DEFAULT_CENTER[0], ADINDAN_DEFAULT_CENTER[1]);
  return { lat, lng };
}
