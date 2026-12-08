import { getRoadGraph, shortestLocalRoadRoute } from './localRoadRoutes';
import {
  cityTravelSeconds,
  estimateDrivingSeconds,
  type DestinationRoutes,
  type ParcelLatLng,
  type RouteOption,
  type RouteOptionId,
  type TravelMode,
} from './routeTypes';

function haversineMeters(a: ParcelLatLng, b: ParcelLatLng): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

type OsrmStep = { name?: string };
type OsrmLeg = { steps?: OsrmStep[] };
type OsrmRoute = {
  distance: number;
  duration: number;
  geometry?: { coordinates: number[][] };
  legs?: OsrmLeg[];
};

function roadNamesFromOsrm(route: OsrmRoute): string[] {
  const names: string[] = [];
  const seen = new Set<string>();
  for (const leg of route.legs ?? []) {
    for (const step of leg.steps ?? []) {
      const n = String(step.name ?? '')
        .trim()
        .replace(/\s+/g, ' ');
      if (!n || n === '-' || seen.has(n.toLowerCase())) continue;
      seen.add(n.toLowerCase());
      names.push(n);
      if (names.length >= 8) return names;
    }
  }
  return names;
}

function toOption(
  id: RouteOptionId,
  label: string,
  route: OsrmRoute,
  mode: TravelMode = 'car',
): RouteOption | null {
  const coords = route.geometry?.coordinates;
  if (!coords?.length) return null;
  const path = coords.map(([lng, lat]) => ({ lat, lng }));
  if (path.length < 2) return null;
  return {
    id,
    label,
    path,
    distanceMeters: route.distance,
    // OSRM car profile can be highway-fast; clamp to city street ETA
    durationSeconds: cityTravelSeconds(route.distance, route.duration, mode),
    roadNames: roadNamesFromOsrm(route),
  };
}

function pathsTooSimilar(
  a: Array<{ lat: number; lng: number }>,
  b: Array<{ lat: number; lng: number }>,
): boolean {
  if (a.length < 2 || b.length < 2) return true;
  const sample = (path: Array<{ lat: number; lng: number }>, t: number) => {
    const i = Math.min(path.length - 1, Math.floor(t * (path.length - 1)));
    return path[i];
  };
  let hits = 0;
  for (const t of [0.25, 0.5, 0.75]) {
    const pa = sample(a, t);
    const pb = sample(b, t);
    if (haversineMeters(pa, pb) < 40) hits += 1;
  }
  return hits >= 2;
}

function rankShortestFirst(options: RouteOption[]): RouteOption[] {
  const labels = ['Primary', 'Alternative 1', 'Alternative 2'] as const;
  const ids: RouteOptionId[] = ['primary', 'alt1', 'alt2'];
  return [...options]
    .sort((a, b) => {
      const da = a.distanceMeters ?? Number.POSITIVE_INFINITY;
      const db = b.distanceMeters ?? Number.POSITIVE_INFINITY;
      if (da !== db) return da - db;
      return (a.durationSeconds ?? 0) - (b.durationSeconds ?? 0);
    })
    .slice(0, 3)
    .map((opt, slot) => ({
      ...opt,
      id: ids[slot],
      label: slot === 0 ? 'Primary (shortest)' : labels[slot],
    }));
}

/**
 * Build Primary / Alt chips.
 * Prefer CIVIS city centerlines when they are not a broken long detour
 * (within 20% of the best OSRM length, or when OSRM is missing).
 */
function assembleOptions(
  cityPath: RouteOption | null,
  osrmPaths: RouteOption[],
): RouteOption[] {
  const labels = ['Primary', 'Alternative 1', 'Alternative 2'] as const;
  const ids: RouteOptionId[] = ['primary', 'alt1', 'alt2'];

  const osrmBest = [...osrmPaths].sort(
    (a, b) =>
      (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity),
  )[0];

  const cityM = cityPath?.distanceMeters ?? Infinity;
  const osrmM = osrmBest?.distanceMeters ?? Infinity;
  const useCity =
    Boolean(cityPath) &&
    (!Number.isFinite(osrmM) || cityM <= osrmM * 1.2);

  if (useCity && cityPath) {
    const alts = osrmPaths
      .filter((o) => !pathsTooSimilar(cityPath.path, o.path))
      .sort(
        (a, b) =>
          (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity),
      )
      .slice(0, 2);

    return [
      {
        ...cityPath,
        id: 'primary',
        label: 'Primary (city streets)',
      },
      ...alts.map((opt, i) => ({
        ...opt,
        id: ids[i + 1],
        label: labels[i + 1],
      })),
    ];
  }

  // Fall back to shortest overall; still surface city path as an alt when useful
  const pooled = [...osrmPaths];
  if (
    cityPath &&
    !pooled.some((o) => pathsTooSimilar(o.path, cityPath.path))
  ) {
    pooled.push(cityPath);
  }
  return rankShortestFirst(pooled);
}

/**
 * Primary follows CIVIS city centerlines (the streets on your map).
 * OSRM OpenStreetMap routes are kept only as alternatives.
 */
function withModeEta(options: RouteOption[], mode: TravelMode): RouteOption[] {
  return options.map((opt) => ({
    ...opt,
    durationSeconds: cityTravelSeconds(
      opt.distanceMeters,
      opt.durationSeconds,
      mode,
    ),
  }));
}

export async function computeFreeParcelRoutes(
  origin: ParcelLatLng,
  destination: ParcelLatLng,
  roadsFC?: GeoJSON.FeatureCollection | null,
  mode: TravelMode = 'car',
): Promise<DestinationRoutes> {
  // Local CIVIS centerline shortest-path — preferred for Jigjiga city streets
  let cityPath: RouteOption | null = null;
  if (roadsFC?.features?.length) {
    try {
      cityPath = shortestLocalRoadRoute(
        getRoadGraph(roadsFC),
        origin,
        destination,
      );
    } catch (e) {
      console.warn('Local centerline routing failed', e);
    }
  }

  // Public OSRM demo is car-only; walk reuses the street path with walk ETA.
  // Prefer Vite proxy in dev; fall back to public OSRM.
  const profiles =
    mode === 'walk' ? (['foot', 'driving'] as const) : (['driving'] as const);
  const pathQuery =
    `${origin.lng},${origin.lat};${destination.lng},${destination.lat}` +
    `?overview=full&geometries=geojson&alternatives=3&steps=true&annotations=false&continue_straight=false`;
  const endpoints = profiles.flatMap((profile) => {
    const query = `/route/v1/${profile}/${pathQuery}`;
    return [`/osrm${query}`, `https://router.project-osrm.org${query}`];
  });

  const osrmPaths: RouteOption[] = [];
  let lastError: unknown = null;

  for (const url of endpoints) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
      const data = (await res.json()) as {
        code?: string;
        routes?: OsrmRoute[];
      };
      if (data.code && data.code !== 'Ok') {
        throw new Error(data.code);
      }
      const raw = data.routes ?? [];
      for (let i = 0; i < raw.length; i++) {
        const opt = toOption('primary', 'Primary', raw[i], mode);
        if (!opt) continue;
        if (osrmPaths.some((o) => pathsTooSimilar(o.path, opt.path))) continue;
        osrmPaths.push(opt);
      }
      if (raw.length) break;
    } catch (e) {
      lastError = e;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  const options = withModeEta(assembleOptions(cityPath, osrmPaths), mode);
  if (options.length) {
    return { options, onRoadNetwork: true, travelMode: mode };
  }

  console.warn('OSRM routing failed, using direct line', lastError);
  const distanceMeters = haversineMeters(origin, destination);
  return {
    onRoadNetwork: false,
    travelMode: mode,
    options: [
      {
        id: 'primary',
        label: 'Direct (no street data)',
        path: [
          { lat: origin.lat, lng: origin.lng },
          { lat: destination.lat, lng: destination.lng },
        ],
        distanceMeters,
        durationSeconds: estimateDrivingSeconds(distanceMeters, mode),
        roadNames: [],
      },
    ],
  };
}

/** @deprecated use computeFreeParcelRoutes */
export async function computeFreeParcelRoute(
  origin: ParcelLatLng,
  destination: ParcelLatLng,
) {
  const bundle = await computeFreeParcelRoutes(origin, destination);
  const primary = bundle.options[0];
  return {
    path: primary.path,
    distanceMeters: primary.distanceMeters,
    durationSeconds: primary.durationSeconds,
    roadNames: primary.roadNames,
  };
}
