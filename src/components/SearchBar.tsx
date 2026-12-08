import { useMemo, useState } from 'react';
import type { AddressRecord } from '../lib/addressModel';
import { shortStreetAddress } from '../lib/addressModel';
import type { RoadAddress } from '../lib/dudahiddiRoadNames';
import type { PlaceHit } from '../lib/googlePlaces';
import { usePlaceSuggestions } from '../hooks/usePlaceSuggestions';

type Props = {
  addresses: AddressRecord[];
  namedRoads: RoadAddress[];
  searchReady: boolean;
  placesEnabled?: boolean;
  onSelectParcel: (a: AddressRecord) => void;
  onSelectRoad: (r: RoadAddress) => void;
  onSelectPlace?: (p: PlaceHit) => void;
};

function matchParcels(addresses: AddressRecord[], q: string): AddressRecord[] {
  const x = q.trim().toLowerCase();
  if (!x) return [];
  const tokens = x.split(/\s+/).filter(Boolean);
  const scored = addresses
    .map((a) => {
      const id = a.id.toLowerCase();
      const upi = a.upi.toLowerCase();
      const file = a.fileNo.toLowerCase();
      const hay = [
        id,
        upi,
        a.street,
        a.siteNo,
        a.fileNo,
        a.blockNo,
        a.owner,
        shortStreetAddress(a),
      ]
        .join(' ')
        .toLowerCase();
      const exact = id === x || upi === x || file === x;
      const hit =
        exact || hay.includes(x) || tokens.every((tok) => hay.includes(tok));
      if (!hit) return null;
      return { a, score: exact ? 0 : 1 };
    })
    .filter((x): x is { a: AddressRecord; score: number } => Boolean(x))
    .sort((p, q) => p.score - q.score)
    .slice(0, 8)
    .map((x) => x.a);
  return scored;
}

function matchRoads(roads: RoadAddress[], q: string): RoadAddress[] {
  const x = q.trim().toLowerCase();
  if (!x || x.length < 2) return [];
  return roads.filter((r) => r.name.toLowerCase().includes(x)).slice(0, 4);
}

export function SearchBar({
  addresses,
  namedRoads,
  searchReady,
  placesEnabled = false,
  onSelectParcel,
  onSelectRoad,
  onSelectPlace,
}: Props) {
  const [q, setQ] = useState('');
  const [hint, setHint] = useState<string | null>(null);
  const parcels = useMemo(() => matchParcels(addresses, q), [addresses, q]);
  const roads = useMemo(() => matchRoads(namedRoads, q), [namedRoads, q]);
  const { places, loading: placesLoading } = usePlaceSuggestions(
    q,
    placesEnabled && searchReady && q.trim().length >= 2,
  );
  const open = q.trim().length > 0;

  const pickParcel = (a: AddressRecord) => {
    onSelectParcel(a);
    setQ('');
    setHint(null);
  };

  const pickRoad = (r: RoadAddress) => {
    onSelectRoad(r);
    setQ('');
    setHint(null);
  };

  const pickPlace = (p: PlaceHit) => {
    onSelectPlace?.(p);
    setQ('');
    setHint(null);
  };

  const applyFirst = () => {
    if (parcels[0]) {
      pickParcel(parcels[0]);
      return;
    }
    if (roads[0]) {
      pickRoad(roads[0]);
      return;
    }
    if (places[0]) {
      pickPlace(places[0]);
      return;
    }
    setHint(
      q.trim()
        ? `No match for “${q.trim()}”.`
        : 'Type a parcel ID, place, or owner name.',
    );
  };

  return (
    <div className="search">
      <div className="search-shell">
        <form
          className="search-form"
          onSubmit={(e) => {
            e.preventDefault();
            applyFirst();
          }}
        >
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setHint(null);
            }}
            placeholder={
              searchReady
                ? placesEnabled
                  ? 'Search address, parcel or place'
                  : 'Search address or parcel'
                : 'Indexing parcels…'
            }
            disabled={!searchReady}
            aria-label="Search address, parcel or place"
            autoComplete="off"
          />
          <button type="submit" className="btn" disabled={!searchReady}>
            Search
          </button>
        </form>
      </div>
      {open && (
        <ul className="search-results">
          {parcels.length > 0 && (
            <li className="search-section" aria-hidden>
              Parcels
            </li>
          )}
          {parcels.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  pickParcel(a);
                }}
              >
                <strong>{a.upi}</strong>
                <span>
                  {a.fileNo ? `File ${a.fileNo}` : shortStreetAddress(a)}
                  {a.owner ? ` · ${a.owner}` : ''}
                  {a.blockNo ? ` · ${a.blockNo}` : ''}
                </span>
              </button>
            </li>
          ))}
          {roads.length > 0 && (
            <li className="search-section" aria-hidden>
              Roads
            </li>
          )}
          {roads.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  pickRoad(r);
                }}
              >
                <strong>Road</strong>
                <span>{r.name}</span>
              </button>
            </li>
          ))}
          {placesEnabled && (places.length > 0 || placesLoading) && (
            <li className="search-section" aria-hidden>
              Places
            </li>
          )}
          {placesLoading && places.length === 0 && (
            <li className="search-empty">Looking up places…</li>
          )}
          {places.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  pickPlace(p);
                }}
              >
                <strong>{p.label}</strong>
                <span>{p.secondary || 'Google Places'}</span>
              </button>
            </li>
          ))}
          {parcels.length === 0 &&
            roads.length === 0 &&
            places.length === 0 &&
            !placesLoading && (
              <li className="search-empty">
                No match for “{q.trim()}”
              </li>
            )}
        </ul>
      )}
      {hint && <p className="search-hint">{hint}</p>}
    </div>
  );
}
