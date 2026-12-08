export type ParcelLatLng = { lat: number; lng: number };

export type RouteOptionId = 'primary' | 'alt1' | 'alt2';

/** App travel mode for destination routing. */
export type TravelMode = 'car' | 'walk';

/** From/To for Directions — parcel registry or Google Place. */
export type RouteEndpointInput = {
  id?: string;
  label: string;
  lat: number;
  lng: number;
};

export type RouteOption = {
  id: RouteOptionId;
  label: string;
  path: Array<{ lat: number; lng: number }>;
  distanceMeters: number | null;
  durationSeconds: number | null;
  /** Named roads along the path when the router provides them. */
  roadNames: string[];
};

export type DestinationRoutes = {
  options: RouteOption[];
  /** True when path follows a street network (not a crow-fly stub). */
  onRoadNetwork: boolean;
  travelMode: TravelMode;
  /** Origin parcel (From) — green marker on the map. */
  from?: ParcelLatLng;
  /** Destination parcel (To) — red marker on the map. */
  to?: ParcelLatLng;
};

/** @deprecated Prefer RouteOption; kept for gradual map prop updates. */
export type GoogleRouteResult = {
  path: Array<{ lat: number; lng: number }>;
  distanceMeters: number | null;
  durationSeconds: number | null;
  roadNames?: string[];
};

export function formatMeters(m: number | null): string {
  if (m == null || !Number.isFinite(m)) return '—';
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(2)} km`;
}

/**
 * Precise travel time — do not round everything to whole minutes
 * (short parcel routes were stuck showing "3 min").
 */
export function formatDuration(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec) || sec < 0) return '—';
  const total = Math.round(sec);
  if (total < 60) return `${Math.max(1, total)} sec`;

  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  if (hours > 0) {
    return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`;
  }
  // Under 1 hour: show minutes + seconds so 2:53 ≠ 3:00 ≠ 3:20
  if (seconds === 0) return `${minutes} min`;
  return `${minutes} min ${seconds} sec`;
}

/**
 * City-street ETA from road metres — not highway.
 * Car ~16 km/h dense streets; walk ~4.8 km/h.
 */
export function estimateDrivingSeconds(
  distanceMeters: number,
  mode: TravelMode = 'car',
): number {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) return 0;
  const citySpeedKmh = mode === 'walk' ? 4.8 : 16;
  return distanceMeters / (citySpeedKmh / 3.6);
}

/**
 * Prefer a city-street ETA when the router returns a highway-fast time.
 * Keeps parcel-to-parcel times realistic inside Jigjiga.
 * Walking always uses pedestrian speed (ignore car-router durations).
 */
export function cityTravelSeconds(
  distanceMeters: number | null,
  routerSeconds: number | null,
  mode: TravelMode = 'car',
): number | null {
  const fromDistance =
    distanceMeters != null && Number.isFinite(distanceMeters)
      ? estimateDrivingSeconds(distanceMeters, mode)
      : null;
  if (mode === 'walk') return fromDistance;
  if (
    routerSeconds == null ||
    !Number.isFinite(routerSeconds) ||
    routerSeconds <= 0
  ) {
    return fromDistance;
  }
  if (fromDistance == null) return routerSeconds;
  // Never show faster than city average for this distance
  return Math.max(routerSeconds, fromDistance);
}

export function travelModeLabel(mode: TravelMode = 'car'): string {
  return mode === 'walk' ? 'Walk' : 'Car';
}

export function formatRouteSummary(r: {
  distanceMeters: number | null;
  durationSeconds: number | null;
}): string {
  return `${formatMeters(r.distanceMeters)} · ${formatDuration(r.durationSeconds)}`;
}

export function activeRouteOption(
  routes: DestinationRoutes | null,
  activeId: RouteOptionId,
): RouteOption | null {
  if (!routes?.options.length) return null;
  return routes.options.find((o) => o.id === activeId) ?? routes.options[0] ?? null;
}

/** Human status line for the active route card — matches what is actually drawn. */
export function routeStatusLine(
  routes: DestinationRoutes,
  active: RouteOption,
): string {
  const primary = routes.options.find((o) => o.id === 'primary') ?? routes.options[0];
  const direct =
    !routes.onRoadNetwork ||
    active.path.length < 3 ||
    active.label.toLowerCase().includes('direct');

  if (direct) {
    return 'Straight line — no street route available';
  }

  if (active.id === 'primary') {
    return active.label.includes('city')
      ? 'Along municipal city streets'
      : 'Shortest road on the street network';
  }

  const extra =
    active.distanceMeters != null &&
    primary?.distanceMeters != null
      ? active.distanceMeters - primary.distanceMeters
      : null;

  if (extra != null && extra > 25) {
    return `${formatMeters(extra)} longer than Primary`;
  }
  return 'Alternative road route';
}
