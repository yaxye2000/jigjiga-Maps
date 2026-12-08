import type { AddressRecord } from './addressModel';
import { shortStreetAddress } from './addressModel';

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportAddressesCsv(rows: AddressRecord[]) {
  const header = [
    'upi',
    'objectId',
    'street',
    'blockNo',
    'fileNo',
    'owner',
    'phone',
    'zone',
    'status',
    'longitude_wgs84',
    'latitude_wgs84',
    'shapeArea_m2',
    'source',
    'source_crs',
  ];
  const lines = [header.join(',')];
  for (const a of rows) {
    const cells = [
      a.upi,
      a.objectId,
      shortStreetAddress(a),
      a.blockNo,
      a.fileNo,
      a.owner,
      a.phone,
      a.zone,
      a.status,
      a.lng.toFixed(6),
      a.lat.toFixed(6),
      a.shapeArea ?? '',
      a.matched ? 'Dudahid_Matched_Only' : '',
      'EPSG:20138',
    ].map((v) => `"${String(v).replace(/"/g, '""')}"`);
    lines.push(cells.join(','));
  }
  downloadBlob(
    'jigjiga-dudahiddi-registry.csv',
    new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' }),
  );
}

export function exportAddressesGeoJson(
  rows: AddressRecord[],
  digitizedFC: GeoJSON.FeatureCollection,
) {
  const features: GeoJSON.Feature[] = [];
  for (const a of rows) {
    const f = digitizedFC.features[a.featureIndex];
    if (!f?.geometry) continue;
    features.push({
      type: 'Feature',
      properties: {
        upi: a.upi,
        objectId: a.objectId,
        street: a.street,
        blockNo: a.blockNo,
        fileNo: a.fileNo,
        owner: a.owner,
        phone: a.phone,
        zone: a.zone,
        status: a.status,
        source: 'Dudahid_Matched_Only',
        source_crs: 'EPSG:20138',
        display_crs: 'EPSG:4326',
      },
      geometry: f.geometry,
    });
  }
  const fc: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features };
  downloadBlob(
    'jigjiga-dudahiddi-registry.geojson',
    new Blob([JSON.stringify(fc)], { type: 'application/geo+json' }),
  );
}
