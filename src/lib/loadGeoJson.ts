import { gunzipSync, strFromU8 } from 'fflate';

function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedPath = path
    .replace(/^\//, '')
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/');
  return `${normalizedBase}${normalizedPath}`;
}

function looksLikeJson(bytes: Uint8Array): boolean {
  for (let i = 0; i < Math.min(bytes.length, 64); i++) {
    const c = bytes[i];
    if (c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d) continue;
    return c === 0x7b || c === 0x5b; // { or [
  }
  return false;
}

function isGzip(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

function bytesToGeoJsonText(bytes: Uint8Array, url: string): string {
  if (!bytes.length) {
    throw new Error(`Empty response for ${url}`);
  }

  // Prefer explicit gzip magic — Vite/browsers sometimes strip Content-Encoding.
  if (isGzip(bytes)) {
    try {
      return strFromU8(gunzipSync(bytes));
    } catch (e) {
      const reason = e instanceof Error ? e.message : 'unknown';
      throw new Error(`Could not decompress ${url}: ${reason}`);
    }
  }

  if (looksLikeJson(bytes)) {
    return new TextDecoder().decode(bytes);
  }

  // Last resort: try gzip anyway (some hosts mangle headers).
  try {
    return strFromU8(gunzipSync(bytes));
  } catch {
    throw new Error(
      `Could not read ${url}: not JSON and not valid gzip (check the file in public/).`,
    );
  }
}

function parseFeatureCollection(text: string, url: string): GeoJSON.FeatureCollection {
  try {
    return JSON.parse(text) as GeoJSON.FeatureCollection;
  } catch {
    throw new Error(`Invalid GeoJSON after reading ${url}`);
  }
}

const EMPTY_FC: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

export async function loadGzipGeoJSON(path: string): Promise<GeoJSON.FeatureCollection> {
  const url = assetUrl(path);
  let res: Response;
  try {
    res = await fetch(url, { cache: 'no-store' });
  } catch {
    throw new Error(
      `Network error loading ${url}. Start the app with npm run dev (or deploy to Netlify) — do not open the HTML file directly.`,
    );
  }

  if (!res.ok) {
    throw new Error(
      `Failed to load ${url} (HTTP ${res.status}). Check that the GeoJSON files are in public/ and published with the site.`,
    );
  }

  const bytes = new Uint8Array(await res.arrayBuffer());
  const text = bytesToGeoJsonText(bytes, url);
  return parseFeatureCollection(text, url);
}

/** Load a GeoJSON / GeoJSON.gz layer, or an empty FeatureCollection when absent (404). */
export async function loadGzipGeoJSONOptional(
  path: string,
): Promise<GeoJSON.FeatureCollection> {
  const url = assetUrl(path);
  let res: Response;
  try {
    res = await fetch(url, { cache: 'no-store' });
  } catch {
    return EMPTY_FC;
  }
  if (res.status === 404) return EMPTY_FC;
  if (!res.ok) {
    throw new Error(`Failed to load ${url} (HTTP ${res.status}).`);
  }

  const bytes = new Uint8Array(await res.arrayBuffer());
  if (!bytes.length) return EMPTY_FC;

  try {
    const text = bytesToGeoJsonText(bytes, url);
    return parseFeatureCollection(text, url);
  } catch {
    // Optional layers must not block boot if a file is corrupt.
    console.warn(`Skipping optional GIS layer ${url}`);
    return EMPTY_FC;
  }
}

export const GIS_FILES = {
  centerline: 'centerline.geojson.gz',
  /** SP land use — plain GeoJSON (WGS84). .gz was unreliable under Vite static serve. */
  landuse: 'landuse.geojson',
  detail_plan: 'detail_plan.geojson.gz',
  /** Official matched Dudahid parcels (EPSG:20138). */
  dudahid_matched: 'dudahid_matched.geojson.gz',
  /** Road-network faces (urban blocks) from centerline polygonize. */
  blocks: 'blocks.geojson.gz',
} as const;
