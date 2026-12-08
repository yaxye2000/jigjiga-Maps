import type { AddressRecord } from './addressModel';

export type MaxZoomSample = {
  upi: string;
  lat: number;
  lng: number;
  maxZoom: number | null;
  error?: string;
};

/** Highest imagery zoom Google can serve at a point (satellite MaxZoomService). */
export function getMaxZoomAtLatLng(
  lat: number,
  lng: number,
): Promise<number | null> {
  return new Promise((resolve) => {
    if (typeof google === 'undefined' || !google.maps?.MaxZoomService) {
      resolve(null);
      return;
    }
    const service = new google.maps.MaxZoomService();
    service.getMaxZoomAtLatLng({ lat, lng }, (response) => {
      if (response?.status !== 'OK' || response.zoom == null) {
        resolve(null);
        return;
      }
      resolve(response.zoom);
    });
  });
}

/**
 * Probe Google MaxZoomService at sample parcel locations
 * to evaluate whether premium imagery is warranted.
 */
export async function probeMaxZoomAtParcels(
  map: google.maps.Map,
  samples: AddressRecord[],
): Promise<MaxZoomSample[]> {
  const service = new google.maps.MaxZoomService();
  const out: MaxZoomSample[] = [];

  for (const a of samples) {
    const result = await new Promise<MaxZoomSample>((resolve) => {
      service.getMaxZoomAtLatLng({ lat: a.lat, lng: a.lng }, (response) => {
        if (response?.status !== 'OK' || response.zoom == null) {
          resolve({
            upi: a.upi,
            lat: a.lat,
            lng: a.lng,
            maxZoom: null,
            error: response?.status ?? 'UNKNOWN',
          });
          return;
        }
        resolve({
          upi: a.upi,
          lat: a.lat,
          lng: a.lng,
          maxZoom: response.zoom,
        });
      });
    });
    out.push(result);
    // Yield so the UI stays responsive
    await new Promise<void>((r) => setTimeout(r, 0));
  }

  // Keep map reference used (service is map-independent but API expects Maps loaded)
  void map;
  return out;
}

export function summarizeMaxZoom(samples: MaxZoomSample[]): string {
  const zooms = samples
    .map((s) => s.maxZoom)
    .filter((z): z is number => z != null);
  if (!zooms.length) return 'No MaxZoom samples returned — check API key and Maps JS enablement.';
  const min = Math.min(...zooms);
  const max = Math.max(...zooms);
  const avg = zooms.reduce((a, b) => a + b, 0) / zooms.length;
  return `Google satellite MaxZoom at ${zooms.length} Jigjiga parcels: min ${min}, max ${max}, avg ${avg.toFixed(1)}. Buy premium imagery only if this is insufficient for planning work.`;
}
