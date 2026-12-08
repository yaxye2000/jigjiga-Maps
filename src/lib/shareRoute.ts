import type { ParcelLatLng, TravelMode } from './routeTypes';

export type SharedDirections = {
  from: ParcelLatLng;
  to: ParcelLatLng;
  mode: TravelMode;
};

/** In-app share link — stays on Jigjiga Maps (hash deep-link). */
export function buildAppDirectionsUrl(
  from: ParcelLatLng,
  to: ParcelLatLng,
  mode: TravelMode,
): string {
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}${window.location.search}`
      : '';
  const hash = `dir/${from.lat.toFixed(6)},${from.lng.toFixed(6)}/${to.lat.toFixed(6)},${to.lng.toFixed(6)}/${mode}`;
  return `${base}#${hash}`;
}

export function buildDirectionsShareText(
  from: ParcelLatLng,
  to: ParcelLatLng,
  mode: TravelMode,
): string {
  const url = buildAppDirectionsUrl(from, to, mode);
  const label = mode === 'walk' ? 'Walk' : 'Car';
  return `Jigjiga Maps directions (${label})\n${url}`;
}

export function parseDirectionsHash(
  hash: string = typeof window !== 'undefined' ? window.location.hash : '',
): SharedDirections | null {
  const raw = hash.replace(/^#/, '').trim();
  // dir/lat,lng/lat,lng/car|walk (legacy motorbike links open as car)
  const m = raw.match(
    /^dir\/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)\/(car|walk|motorbike)$/i,
  );
  if (!m) return null;
  const from = { lat: Number(m[1]), lng: Number(m[2]) };
  const to = { lat: Number(m[3]), lng: Number(m[4]) };
  if (
    ![from.lat, from.lng, to.lat, to.lng].every((n) => Number.isFinite(n))
  ) {
    return null;
  }
  const rawMode = m[5].toLowerCase();
  const mode: TravelMode = rawMode === 'walk' ? 'walk' : 'car';
  return { from, to, mode };
}

export async function shareDirectionsInApp(
  from: ParcelLatLng,
  to: ParcelLatLng,
  mode: TravelMode,
): Promise<'shared' | 'copied'> {
  const url = buildAppDirectionsUrl(from, to, mode);
  const text = buildDirectionsShareText(from, to, mode);
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({
        title: 'Jigjiga Maps directions',
        text,
        url,
      });
      return 'shared';
    } catch (e) {
      // fall through to clipboard unless user cancelled
      if (e instanceof DOMException && e.name === 'AbortError') throw e;
    }
  }
  await navigator.clipboard.writeText(url);
  return 'copied';
}
