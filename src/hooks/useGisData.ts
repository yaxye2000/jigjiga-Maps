import { useEffect, useState } from 'react';
import {
  buildAddressesAsync,
  buildRoads,
  type AddressRecord,
  type RoadRecord,
} from '../lib/addressModel';
import {
  applyDudahiddiRoadNames,
  buildNamedRoadAddresses,
  type RoadAddress,
} from '../lib/dudahiddiRoadNames';
import { districtsAsFeatureCollection } from '../lib/districts';
import { normalizeLanduseFc } from '../lib/landuseStyle';
import { GIS_FILES, loadGzipGeoJSON, loadGzipGeoJSONOptional } from '../lib/loadGeoJson';
import { normalizeMatchedParcels } from '../lib/matchedParcels';
import { activeNeighborhoods } from '../lib/neighborhoodRegistry';
import {
  addressToWgs84,
  reprojectFeatureCollection,
  roadAddressToWgs84,
} from '../lib/reproject';

export type GisBundle = {
  /** WGS84 for Google Data layers */
  roadsFC: GeoJSON.FeatureCollection;
  parcelsFC: GeoJSON.FeatureCollection;
  digitizedFC: GeoJSON.FeatureCollection;
  blocksFC: GeoJSON.FeatureCollection;
  /** Planning land use (already WGS84 from SP export). */
  landuseFC: GeoJSON.FeatureCollection;
  districtsFC: GeoJSON.FeatureCollection;
  roads: RoadRecord[];
  namedRoads: RoadAddress[];
  addresses: AddressRecord[];
  digitizedAddresses: AddressRecord[];
  searchReady: boolean;
};

export type LoadProgress = { pct: number; label: string };

function mergeFeatureCollections(
  parts: GeoJSON.FeatureCollection[],
): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: parts.flatMap((fc) => fc.features),
  };
}

export function useGisData() {
  const [data, setData] = useState<GisBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<LoadProgress>({
    pct: 4,
    label: 'Starting…',
  });

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        setProgress({ pct: 12, label: 'Downloading roads, parcels, land use & blocks…' });

        const live = activeNeighborhoods();
        const matchedPaths = live
          .map((n) => n.matchedGeoJsonGz)
          .filter((p): p is string => Boolean(p));

        const [roadsRaw, blocksRaw, landuseRaw, ...matchedRaws] = await Promise.all([
          loadGzipGeoJSON(GIS_FILES.centerline),
          loadGzipGeoJSON(GIS_FILES.blocks),
          loadGzipGeoJSONOptional(GIS_FILES.landuse),
          ...matchedPaths.map((p) =>
            p === GIS_FILES.dudahid_matched
              ? loadGzipGeoJSON(p)
              : loadGzipGeoJSONOptional(p),
          ),
        ]);
        if (cancelled) return;

        setProgress({ pct: 40, label: 'Building address index (Adindan)…' });

        const roadsFCAdindan = applyDudahiddiRoadNames(roadsRaw);
        const digitizedFCAdindan = mergeFeatureCollections(
          matchedRaws.map((raw) => normalizeMatchedParcels(raw)),
        );
        const blocksFCAdindan = blocksRaw;
        const roads = buildRoads(roadsFCAdindan);
        const namedRoadsAdindan = buildNamedRoadAddresses(roads);

        const digitizedAddressesAdindan = await buildAddressesAsync(
          digitizedFCAdindan,
          roads,
          blocksFCAdindan,
          {
            batchSize: 300,
            onProgress: (done, total) => {
              if (cancelled || !total) return;
              const pct = 40 + Math.round((done / total) * 35);
              setProgress({
                pct,
                label: `Indexing parcels… ${done.toLocaleString()} / ${total.toLocaleString()}`,
              });
            },
          },
        );
        if (cancelled) return;

        setProgress({ pct: 82, label: 'Reprojecting to WGS84 for Google Maps…' });
        await new Promise<void>((r) => setTimeout(r, 0));

        const roadsFC = reprojectFeatureCollection(roadsFCAdindan);
        const digitizedFC = reprojectFeatureCollection(digitizedFCAdindan);
        const blocksFC = reprojectFeatureCollection(blocksFCAdindan);
        // SP land use export is already CRS84 (lon/lat) — do not Adindan-reproject.
        const landuseFC = normalizeLanduseFc(landuseRaw);
        const districtsFC = reprojectFeatureCollection(districtsAsFeatureCollection());
        const digitizedAddresses = digitizedAddressesAdindan.map(addressToWgs84);
        const namedRoads = namedRoadsAdindan.map(roadAddressToWgs84);

        if (cancelled) return;

        setProgress({ pct: 100, label: 'Ready' });
        setData({
          roadsFC,
          parcelsFC: { type: 'FeatureCollection', features: [] },
          digitizedFC,
          blocksFC,
          landuseFC,
          districtsFC,
          roads,
          namedRoads,
          addresses: digitizedAddresses,
          digitizedAddresses,
          searchReady: true,
        });
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Failed to load GIS data');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return { data, error, progress };
}
