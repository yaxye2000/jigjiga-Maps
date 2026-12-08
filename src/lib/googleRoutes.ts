import {
  cityTravelSeconds,
  type DestinationRoutes,
  type ParcelLatLng,
  type RouteOption,
  type RouteOptionId,
  type TravelMode,
} from './routeTypes';

export type { ParcelLatLng, DestinationRoutes, RouteOption, RouteOptionId, TravelMode };
export {
  formatMeters,
  formatDuration,
  formatRouteSummary,
  type GoogleRouteResult,
} from './routeTypes';

function pathFromGoogleRoute(route: {
  path?: unknown;
}): Array<{ lat: number; lng: number }> {
  const path: Array<{ lat: number; lng: number }> = [];
  const rawPath = route.path as
    | Array<{ lat: number | (() => number); lng: number | (() => number) }>
    | undefined;
  if (!rawPath?.length) return path;
  for (const p of rawPath) {
    const lat = typeof p.lat === 'function' ? p.lat() : Number(p.lat);
    const lng = typeof p.lng === 'function' ? p.lng() : Number(p.lng);
    path.push({ lat, lng });
  }
  return path;
}

async function requestGoogleRoutes(
  origin: ParcelLatLng,
  destination: ParcelLatLng,
  mode: TravelMode = 'car',
) {
  const { Route } = (await google.maps.importLibrary(
    'routes',
  )) as google.maps.RoutesLibrary;

  const travelMode =
    mode === 'walk'
      ? ('WALKING' as unknown as google.maps.TravelMode)
      : ('DRIVING' as unknown as google.maps.TravelMode);

  return Route.computeRoutes({
    origin,
    destination,
    travelMode,
    fields: ['path', 'distanceMeters', 'durationMillis'],
    ...({ computeAlternativeRoutes: true } as object),
  });
}

/**
 * Google Routes API — primary + alternatives for car or walk.
 */
export async function computeParcelRoutes(
  origin: ParcelLatLng,
  destination: ParcelLatLng,
  mode: TravelMode = 'car',
): Promise<DestinationRoutes> {
  type GRoute = {
    path?: unknown;
    durationMillis?: number;
    distanceMeters?: number;
  };

  const res = await requestGoogleRoutes(origin, destination, mode);
  const routes = res.routes as GRoute[] | undefined;

  if (!routes?.length) {
    throw new Error(
      mode === 'walk'
        ? 'No walking route found between these parcels.'
        : 'No driving route found between these parcels.',
    );
  }

  const labels = ['Primary', 'Alternative 1', 'Alternative 2'] as const;
  const ids: RouteOptionId[] = ['primary', 'alt1', 'alt2'];
  const candidates: RouteOption[] = [];

  for (const route of routes) {
    const path = pathFromGoogleRoute(route);
    if (path.length < 2) continue;
    const durationMillis =
      typeof route.durationMillis === 'number' ? route.durationMillis : null;
    const distanceMeters =
      typeof route.distanceMeters === 'number' ? route.distanceMeters : null;
    const routerSeconds =
      durationMillis != null ? durationMillis / 1000 : null;
    candidates.push({
      id: 'primary',
      label: 'Primary',
      path,
      distanceMeters,
      durationSeconds: cityTravelSeconds(distanceMeters, routerSeconds, mode),
      roadNames: [],
    });
  }

  const options = [...candidates]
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
      durationSeconds: cityTravelSeconds(
        opt.distanceMeters,
        opt.durationSeconds,
        mode,
      ),
    }));

  if (!options.length) {
    throw new Error('No drawable Google route geometry.');
  }

  return {
    options,
    onRoadNetwork: true,
    travelMode: mode,
  };
}

/** Single-route helper (primary only). */
export async function computeParcelRoute(
  origin: ParcelLatLng,
  destination: ParcelLatLng,
  mode: TravelMode = 'car',
) {
  const bundle = await computeParcelRoutes(origin, destination, mode);
  const primary = bundle.options[0];
  return {
    path: primary.path,
    distanceMeters: primary.distanceMeters,
    durationSeconds: primary.durationSeconds,
    roadNames: primary.roadNames,
  };
}
