import { useMemo, useState } from 'react';
import type { AddressRecord } from '../lib/addressModel';
import { shortStreetAddress } from '../lib/addressModel';
import type { RoadAddress } from '../lib/dudahiddiRoadNames';
import type { PlaceHit } from '../lib/googlePlaces';
import { useI18n } from '../lib/LanguageContext';
import { usePlaceSuggestions } from '../hooks/usePlaceSuggestions';

type Props = {
  addresses: AddressRecord[];
  namedRoads: RoadAddress[];
  searchReady: boolean;
  placesEnabled?: boolean;
  recent?: AddressRecord[];
  directionsActive?: boolean;
  onSelectParcel: (a: AddressRecord) => void;
  onSelectRoad: (r: RoadAddress) => void;
  onSelectPlace?: (p: PlaceHit) => void;
  onDirections?: () => void;
};

function matchParcels(addresses: AddressRecord[], q: string): AddressRecord[] {
  const x = q.trim().toLowerCase();
  if (!x) return [];
  const compact = x.replace(/\s+/g, '');
  const noHyphen = compact.replace(/-/g, '');
  const tokens = x.split(/\s+/).filter(Boolean);
  const scored = addresses
    .map((a) => {
      const id = a.id.toLowerCase();
      const upi = a.upi.toLowerCase();
      const file = a.fileNo.toLowerCase();
      const idCompact = id.replace(/-/g, '');
      const upiCompact = upi.replace(/-/g, '');
      const fileCompact = file.replace(/-/g, '');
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
      const exact =
        id === x ||
        upi === x ||
        file === x ||
        id === compact ||
        upi === compact ||
        file === compact ||
        idCompact === noHyphen ||
        upiCompact === noHyphen ||
        fileCompact === noHyphen;
      const prefix =
        id.startsWith(x) ||
        upi.startsWith(x) ||
        file.startsWith(x) ||
        idCompact.startsWith(noHyphen) ||
        upiCompact.startsWith(noHyphen);
      const hit =
        exact ||
        prefix ||
        hay.includes(x) ||
        tokens.every((tok) => hay.includes(tok));
      if (!hit) return null;
      return { a, score: exact ? 0 : prefix ? 1 : 2 };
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
  recent = [],
  directionsActive = false,
  onSelectParcel,
  onSelectRoad,
  onSelectPlace,
  onDirections,
}: Props) {
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const [hint, setHint] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const parcels = useMemo(() => matchParcels(addresses, q), [addresses, q]);
  const roads = useMemo(() => matchRoads(namedRoads, q), [namedRoads, q]);
  const { places, loading: placesLoading } = usePlaceSuggestions(
    q,
    placesEnabled && searchReady && q.trim().length >= 2,
  );
  const querying = q.trim().length > 0;
  const showRecent = focused && !querying && recent.length > 0;
  const open = querying || showRecent;

  const pickParcel = (a: AddressRecord) => {
    onSelectParcel(a);
    setQ('');
    setHint(null);
    setFocused(false);
  };

  const pickRoad = (r: RoadAddress) => {
    onSelectRoad(r);
    setQ('');
    setHint(null);
    setFocused(false);
  };

  const pickPlace = (p: PlaceHit) => {
    onSelectPlace?.(p);
    setQ('');
    setHint(null);
    setFocused(false);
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
      q.trim() ? t('noMatch', { q: q.trim() }) : t('typeToSearch'),
    );
  };

  return (
    <div className={`search jm-gmaps-search ${open ? 'is-open' : ''}`}>
      <div className="search-shell">
        <form
          className="search-form"
          onSubmit={(e) => {
            e.preventDefault();
            applyFirst();
          }}
        >
          <span className="search-leading" aria-hidden>
            ⌕
          </span>
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setHint(null);
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              window.setTimeout(() => setFocused(false), 160);
            }}
            placeholder={
              searchReady
                ? placesEnabled
                  ? t('searchPlaceholderPlaces')
                  : t('searchPlaceholder')
                : t('searchIndexing')
            }
            disabled={!searchReady}
            aria-label={t('searchAria')}
            autoComplete="off"
          />
          {q.trim() ? (
            <button
              type="button"
              className="search-clear"
              aria-label={t('searchClear')}
              onClick={() => {
                setQ('');
                setHint(null);
              }}
            >
              ×
            </button>
          ) : null}
          {onDirections ? (
            <button
              type="button"
              className={`search-dir ${directionsActive ? 'active' : ''}`}
              onClick={onDirections}
              title={t('directions')}
              aria-label={t('openDirections')}
              aria-pressed={directionsActive}
            >
              ↗
            </button>
          ) : (
            <button type="submit" className="btn search-go" disabled={!searchReady}>
              {t('searchGo')}
            </button>
          )}
        </form>
      </div>

      {open && (
        <ul className="search-results">
          {showRecent && (
            <>
              <li className="search-section" aria-hidden>
                {t('recent')}
              </li>
              {recent.map((a) => (
                <li key={`recent-${a.id}`}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pickParcel(a);
                    }}
                  >
                    <strong>{a.upi}</strong>
                    <span>
                      {a.blockNo || a.commune}
                      {a.fileNo ? ` · File ${a.fileNo}` : ''}
                    </span>
                  </button>
                </li>
              ))}
            </>
          )}

          {querying && parcels.length > 0 && (
            <li className="search-section" aria-hidden>
              {t('parcels')}
            </li>
          )}
          {querying &&
            parcels.map((a) => (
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

          {querying && roads.length > 0 && (
            <li className="search-section" aria-hidden>
              {t('roads')}
            </li>
          )}
          {querying &&
            roads.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pickRoad(r);
                  }}
                >
                  <strong>{t('road')}</strong>
                  <span>{r.name}</span>
                </button>
              </li>
            ))}

          {querying && placesEnabled && (places.length > 0 || placesLoading) && (
            <li className="search-section" aria-hidden>
              {t('places')}
            </li>
          )}
          {querying && placesLoading && places.length === 0 && (
            <li className="search-empty">{t('lookingUpPlaces')}</li>
          )}
          {querying &&
            places.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pickPlace(p);
                  }}
                >
                  <strong>{p.label}</strong>
                  <span>{p.secondary || t('googlePlaces')}</span>
                </button>
              </li>
            ))}

          {querying &&
            parcels.length === 0 &&
            roads.length === 0 &&
            places.length === 0 &&
            !placesLoading && (
              <li className="search-empty">{t('noMatch', { q: q.trim() })}</li>
            )}
        </ul>
      )}
      {hint && <p className="search-hint">{hint}</p>}
    </div>
  );
}
