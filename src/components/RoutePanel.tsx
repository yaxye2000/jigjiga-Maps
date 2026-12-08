import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AddressRecord } from '../lib/addressModel';
import { shortStreetAddress } from '../lib/addressModel';
import type { PlaceHit } from '../lib/googlePlaces';
import {
  formatDuration,
  formatMeters,
  formatRouteSummary,
  routeStatusLine,
  travelModeLabel,
  type DestinationRoutes,
  type RouteEndpointInput,
  type RouteOptionId,
  type TravelMode,
} from '../lib/routeTypes';
import { shareDirectionsInApp } from '../lib/shareRoute';
import { usePlaceSuggestions } from '../hooks/usePlaceSuggestions';

type Props = {
  addresses: AddressRecord[];
  selectedId: string | null;
  routes: DestinationRoutes | null;
  activeRouteId: RouteOptionId;
  onActiveRouteId: (id: RouteOptionId) => void;
  routeError: string | null;
  routeLoading: boolean;
  placesEnabled?: boolean;
  onCompute: (
    from: RouteEndpointInput,
    to: RouteEndpointInput,
    mode: TravelMode,
  ) => void;
  onClear: () => void;
  onFocusParcel?: (a: AddressRecord) => void;
  onShareRoute?: () => void;
};

/** Strip paste noise: BOM, zero-width, fancy dashes, quotes, File prefix. */
function normalizeParcelQuery(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/["'`]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^file\s*#?\s*/i, '');
}

function matchParcels(addresses: AddressRecord[], q: string): AddressRecord[] {
  const x = normalizeParcelQuery(q).toLowerCase();
  if (!x) return [];
  const tokens = x.split(/\s+/).filter(Boolean);
  return addresses
    .filter((a) => {
      const hay = [
        a.id,
        a.upi,
        a.street,
        a.siteNo,
        a.fileNo,
        a.blockNo,
        a.owner,
        shortStreetAddress(a),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(x) || tokens.every((t) => hay.includes(t));
    })
    .slice(0, 6);
}

function exactParcel(
  addresses: AddressRecord[],
  q: string,
): AddressRecord | null {
  const x = normalizeParcelQuery(q).toLowerCase();
  if (!x) return null;
  const compact = x.replace(/\s+/g, '');
  const noHyphen = compact.replace(/-/g, '');
  return (
    addresses.find((a) => {
      const id = a.id.toLowerCase();
      const upi = a.upi.toLowerCase();
      const file = a.fileNo.toLowerCase();
      return (
        id === x ||
        upi === x ||
        file === x ||
        id === compact ||
        upi === compact ||
        file === compact ||
        id.replace(/-/g, '') === noHyphen ||
        upi.replace(/-/g, '') === noHyphen ||
        file.replace(/-/g, '') === noHyphen
      );
    }) ?? null
  );
}

function looksCompleteId(q: string): boolean {
  const x = normalizeParcelQuery(q);
  if (!x) return false;
  if (/^(dh|jjg|p)-?\d{3,}$/i.test(x)) return true;
  if (/^\d{3,}$/.test(x)) return true;
  if (/^[a-z0-9][\w./-]{2,}$/i.test(x)) return true;
  return false;
}

function labelFor(a: AddressRecord): string {
  return [a.fileNo ? `File ${a.fileNo}` : null, a.owner || shortStreetAddress(a)]
    .filter(Boolean)
    .join(' · ');
}

/** Ranked parcel pick from typed text — no map click required. */
function resolveParcel(
  addresses: AddressRecord[],
  raw: string,
  excludeId?: string | null,
): AddressRecord | null {
  const q = normalizeParcelQuery(raw);
  if (!q) return null;

  const exact = exactParcel(addresses, q);
  if (exact && exact.id !== excludeId) return exact;

  const x = q.toLowerCase();
  const compact = x.replace(/\s+/g, '');
  const noHyphen = compact.replace(/-/g, '');
  const hits = matchParcels(addresses, q).filter((a) => a.id !== excludeId);
  if (!hits.length) return null;

  const prefix = hits.find((a) => {
    const id = a.id.toLowerCase();
    const upi = a.upi.toLowerCase();
    const file = a.fileNo.toLowerCase();
    return (
      id.startsWith(x) ||
      upi.startsWith(x) ||
      file.startsWith(x) ||
      id.replace(/-/g, '').startsWith(noHyphen) ||
      upi.replace(/-/g, '').startsWith(noHyphen) ||
      file.replace(/-/g, '').startsWith(noHyphen)
    );
  });
  if (prefix) return prefix;

  if (hits.length === 1) return hits[0];
  if (looksCompleteId(q)) return hits[0];
  return null;
}

function parcelEndpoint(a: AddressRecord): RouteEndpointInput {
  return {
    id: a.id,
    label: a.upi,
    lat: a.lat,
    lng: a.lng,
  };
}

function placeEndpoint(p: PlaceHit): RouteEndpointInput {
  return {
    label: p.label,
    lat: p.lat,
    lng: p.lng,
  };
}

function EndpointField({
  role,
  badge,
  accent,
  addresses,
  draft,
  excludeDraft,
  placesEnabled,
  onDraft,
  onPickParcel,
  onPickPlace,
  onMapPick,
  onClear,
}: {
  role: string;
  badge: string;
  accent: 'from' | 'to';
  addresses: AddressRecord[];
  draft: string;
  excludeDraft: string;
  placesEnabled?: boolean;
  onDraft: (v: string) => void;
  onPickParcel: (a: AddressRecord) => void;
  onPickPlace: (p: PlaceHit) => void;
  onMapPick: () => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [showHits, setShowHits] = useState(false);

  const hits = useMemo(
    () => (showHits ? matchParcels(addresses, draft) : []),
    [addresses, draft, showHits],
  );
  const { places, loading: placesLoading } = usePlaceSuggestions(
    draft,
    Boolean(placesEnabled && showHits && draft.trim().length >= 2),
  );

  const acceptTopHit = () => {
    const exclude = normalizeParcelQuery(excludeDraft).toLowerCase();
    const parcel =
      resolveParcel(addresses, draft) ??
      hits.find(
        (a) =>
          a.upi.toLowerCase() !== exclude && a.id.toLowerCase() !== exclude,
      ) ??
      null;
    if (parcel) {
      onPickParcel(parcel);
      setShowHits(false);
      return true;
    }
    if (places[0]) {
      onPickPlace(places[0]);
      setShowHits(false);
      return true;
    }
    return false;
  };

  return (
    <div className={`endpoint endpoint-${accent}`}>
      <div className="endpoint-rail" aria-hidden>
        <span className="endpoint-dot">{badge}</span>
      </div>
      <div className="endpoint-body">
        <div className="endpoint-top">
          <span className="endpoint-role">{role}</span>
          <div className="endpoint-tools">
            <button type="button" className="linkish" onClick={onMapPick}>
              Map pick
            </button>
            {draft.trim() && (
              <button
                type="button"
                className="linkish"
                onClick={() => {
                  onClear();
                  requestAnimationFrame(() => inputRef.current?.focus());
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="endpoint-input-wrap">
          <input
            ref={inputRef}
            type="text"
            inputMode="text"
            className="endpoint-input"
            value={draft}
            onChange={(e) => {
              onDraft(e.target.value);
              setShowHits(true);
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData('text');
              if (!text) return;
              e.preventDefault();
              onDraft(normalizeParcelQuery(text));
              setShowHits(true);
              inputRef.current?.focus();
            }}
            onFocus={() => setShowHits(true)}
            onBlur={() => {
              window.setTimeout(() => setShowHits(false), 140);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                inputRef.current?.blur();
                setShowHits(false);
                return;
              }
              if (e.key === 'Enter') {
                e.preventDefault();
                // Accept top match into the field — routing resolves typed IDs
                // without requiring a map click or suggestion click.
                if (!acceptTopHit()) setShowHits(false);
              }
            }}
            placeholder={
              placesEnabled
                ? `Type parcel ID or place — Enter to use`
                : `Type ${role.toLowerCase()} parcel ID — Enter to use`
            }
            autoComplete="off"
            spellCheck={false}
            aria-label={`${role} location`}
          />
        </div>

        {showHits && draft.trim() && (hits.length > 0 || places.length > 0 || placesLoading) && (
          <ul className="route-hits endpoint-hits">
            {hits.length > 0 && (
              <li className="route-hits-section" aria-hidden>
                Parcels
              </li>
            )}
            {hits.map((a) => {
              const banned = Boolean(
                excludeDraft &&
                  (a.upi.toLowerCase() ===
                    normalizeParcelQuery(excludeDraft).toLowerCase() ||
                    a.id.toLowerCase() ===
                      normalizeParcelQuery(excludeDraft).toLowerCase()),
              );
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    disabled={banned}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      if (banned) return;
                      onPickParcel(a);
                      setShowHits(false);
                    }}
                  >
                    <strong>{a.upi}</strong>
                    <span>
                      {labelFor(a)}
                      {banned ? ' · already used' : ''}
                    </span>
                  </button>
                </li>
              );
            })}
            {placesEnabled && (places.length > 0 || placesLoading) && (
              <li className="route-hits-section" aria-hidden>
                Places
              </li>
            )}
            {placesLoading && places.length === 0 && (
              <li className="route-hits-empty">Looking up places…</li>
            )}
            {places.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onPickPlace(p);
                    setShowHits(false);
                  }}
                >
                  <strong>{p.label}</strong>
                  <span>{p.secondary || 'Google Places'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function RoutePanel({
  addresses,
  selectedId,
  routes,
  activeRouteId,
  onActiveRouteId,
  routeError,
  routeLoading,
  placesEnabled = false,
  onCompute,
  onClear,
  onFocusParcel,
  onShareRoute,
}: Props) {
  const byId = useMemo(
    () => new Map(addresses.map((a) => [a.id, a] as const)),
    [addresses],
  );

  const [fromDraft, setFromDraft] = useState('');
  const [toDraft, setToDraft] = useState('');
  const [fromPlace, setFromPlace] = useState<PlaceHit | null>(null);
  const [toPlace, setToPlace] = useState<PlaceHit | null>(null);
  const [travelMode, setTravelMode] = useState<TravelMode>('car');
  const [localError, setLocalError] = useState<string | null>(null);
  const [fromLocked, setFromLocked] = useState(false);
  const [shareHint, setShareHint] = useState<string | null>(null);
  const lastQuery = useRef<{
    from: RouteEndpointInput;
    to: RouteEndpointInput;
    mode: TravelMode;
  } | null>(null);

  useEffect(() => {
    if (!selectedId || fromLocked) return;
    const a = byId.get(selectedId);
    if (!a) return;
    if (
      toDraft &&
      normalizeParcelQuery(toDraft).toLowerCase() === a.upi.toLowerCase()
    ) {
      return;
    }
    setFromDraft(a.upi);
    setFromPlace(null);
  }, [selectedId, fromLocked, toDraft, byId]);

  const canAttempt =
    Boolean(normalizeParcelQuery(fromDraft) && normalizeParcelQuery(toDraft)) &&
    !routeLoading;

  const active =
    routes?.options.find((o) => o.id === activeRouteId) ??
    routes?.options[0] ??
    null;

  useEffect(() => {
    if (!routes?.options.length) return;
    if (routes.options.some((o) => o.id === activeRouteId)) return;
    onActiveRouteId(routes.options[0].id);
  }, [routes, activeRouteId, onActiveRouteId]);

  // Re-run with walk/car ETA when the user toggles mode after a successful route.
  useEffect(() => {
    const q = lastQuery.current;
    if (!q || !routes) return;
    if (q.mode === travelMode) return;
    lastQuery.current = { ...q, mode: travelMode };
    onCompute(q.from, q.to, travelMode);
  }, [travelMode, routes, onCompute]);

  const resolveEndpoint = useCallback(
    (
      draft: string,
      place: PlaceHit | null,
      excludeId?: string | null,
    ): RouteEndpointInput | null => {
      const parcel = resolveParcel(addresses, draft, excludeId);
      if (parcel) return parcelEndpoint(parcel);
      if (place) {
        const draftNorm = normalizeParcelQuery(draft).toLowerCase();
        const labelNorm = place.label.trim().toLowerCase();
        if (
          !draftNorm ||
          labelNorm === draftNorm ||
          labelNorm.includes(draftNorm) ||
          draftNorm.includes(labelNorm)
        ) {
          return placeEndpoint(place);
        }
      }
      return null;
    },
    [addresses],
  );

  const runRoute = useCallback(() => {
    setLocalError(null);
    setShareHint(null);
    const from = resolveEndpoint(fromDraft, fromPlace);
    if (!from) {
      setLocalError(
        placesEnabled
          ? 'From not found — pick a parcel or Places suggestion.'
          : 'From parcel not found — check the ID and try again.',
      );
      return;
    }
    const to = resolveEndpoint(toDraft, toPlace, from.id ?? null);
    if (!to) {
      setLocalError(
        placesEnabled
          ? 'To not found — pick a parcel or Places suggestion.'
          : 'To parcel not found — check the ID and try again.',
      );
      return;
    }
    if (
      from.id &&
      to.id &&
      from.id === to.id
    ) {
      setLocalError('From and To must be different.');
      return;
    }
    if (
      Math.abs(from.lat - to.lat) < 1e-7 &&
      Math.abs(from.lng - to.lng) < 1e-7
    ) {
      setLocalError('From and To must be different locations.');
      return;
    }

    setFromDraft(from.label);
    setToDraft(to.label);
    setFromLocked(true);
    lastQuery.current = { from, to, mode: travelMode };
    if (from.id) {
      const a = byId.get(from.id);
      if (a) onFocusParcel?.(a);
    }
    onCompute(from, to, travelMode);
  }, [
    fromDraft,
    toDraft,
    fromPlace,
    toPlace,
    travelMode,
    resolveEndpoint,
    placesEnabled,
    byId,
    onFocusParcel,
    onCompute,
  ]);

  const swapEnds = () => {
    setFromDraft(toDraft);
    setToDraft(fromDraft);
    setFromPlace(toPlace);
    setToPlace(fromPlace);
    setFromLocked(true);
    setLocalError(null);
    setShareHint(null);
    onClear();
    lastQuery.current = null;
  };

  const canShare = Boolean(routes?.from && routes?.to);

  const handleShare = async () => {
    if (!routes?.from || !routes?.to) return;
    try {
      const result = await shareDirectionsInApp(
        routes.from,
        routes.to,
        routes.travelMode,
      );
      setShareHint(result === 'shared' ? 'Shared' : 'Link copied');
      onShareRoute?.();
    } catch {
      setShareHint('Could not share — try Copy again');
    }
  };

  return (
    <section className="panel route-panel">
      <header className="route-header">
        <div>
          <p className="panel-kicker">Destination</p>
          <h3>Route finder</h3>
        </div>
        {(fromDraft || toDraft || routes) && (
          <button
            type="button"
            className="btn ghost btn-compact"
            onClick={() => {
              setFromDraft('');
              setToDraft('');
              setFromPlace(null);
              setToPlace(null);
              setFromLocked(false);
              setLocalError(null);
              setShareHint(null);
              lastQuery.current = null;
              onClear();
            }}
          >
            Reset
          </button>
        )}
      </header>

      <p className="muted small route-lead">
        Type From and To parcel IDs
        {placesEnabled ? ' or places' : ''}
        — no map click needed — then Show the way.
      </p>

      <div className="route-modes" role="group" aria-label="Travel mode">
        <button
          type="button"
          className={travelMode === 'car' ? 'active' : ''}
          onClick={() => setTravelMode('car')}
        >
          Car
        </button>
        <button
          type="button"
          className={travelMode === 'walk' ? 'active' : ''}
          onClick={() => setTravelMode('walk')}
        >
          Walk
        </button>
      </div>

      <div className="endpoint-stack">
        <EndpointField
          role="From"
          badge="A"
          accent="from"
          addresses={addresses}
          draft={fromDraft}
          excludeDraft={toDraft}
          placesEnabled={placesEnabled}
          onDraft={(v) => {
            setFromDraft(v);
            setFromPlace(null);
            setFromLocked(true);
            setLocalError(null);
          }}
          onPickParcel={(a) => {
            setFromDraft(a.upi);
            setFromPlace(null);
            setFromLocked(true);
            setLocalError(null);
          }}
          onPickPlace={(p) => {
            setFromDraft(p.label);
            setFromPlace(p);
            setFromLocked(true);
            setLocalError(null);
          }}
          onClear={() => {
            setFromDraft('');
            setFromPlace(null);
            setFromLocked(true);
            setLocalError(null);
          }}
          onMapPick={() => {
            if (!selectedId) return;
            const a = byId.get(selectedId);
            if (!a) return;
            if (
              toDraft &&
              normalizeParcelQuery(toDraft).toLowerCase() === a.upi.toLowerCase()
            ) {
              return;
            }
            setFromDraft(a.upi);
            setFromPlace(null);
            setFromLocked(true);
            setLocalError(null);
          }}
        />
        <div className="endpoint-connector" aria-hidden>
          <button
            type="button"
            className="route-swap"
            title="Swap From and To"
            aria-label="Swap From and To"
            onClick={swapEnds}
          >
            ⇅
          </button>
        </div>
        <EndpointField
          role="To"
          badge="B"
          accent="to"
          addresses={addresses}
          draft={toDraft}
          excludeDraft={fromDraft}
          placesEnabled={placesEnabled}
          onDraft={(v) => {
            setToDraft(v);
            setToPlace(null);
            setLocalError(null);
          }}
          onPickParcel={(a) => {
            setToDraft(a.upi);
            setToPlace(null);
            setLocalError(null);
          }}
          onPickPlace={(p) => {
            setToDraft(p.label);
            setToPlace(p);
            setLocalError(null);
          }}
          onClear={() => {
            setToDraft('');
            setToPlace(null);
            setLocalError(null);
          }}
          onMapPick={() => {
            if (!selectedId) return;
            const a = byId.get(selectedId);
            if (!a) return;
            if (
              fromDraft &&
              normalizeParcelQuery(fromDraft).toLowerCase() ===
                a.upi.toLowerCase()
            ) {
              return;
            }
            setToDraft(a.upi);
            setToPlace(null);
            setLocalError(null);
          }}
        />
      </div>

      <div className="route-actions">
        <button
          type="button"
          className="btn route-go"
          disabled={!canAttempt}
          onClick={runRoute}
        >
          {routeLoading
            ? `Finding ${travelModeLabel(travelMode).toLowerCase()} routes…`
            : 'Show the way'}
        </button>
      </div>

      {!canAttempt && !routeLoading && (
        <p className="muted small route-hint">
          {!normalizeParcelQuery(fromDraft)
            ? placesEnabled
              ? 'Set From — parcel ID, Map pick, or Places'
              : 'Set From — paste a parcel ID or use Map pick'
            : !normalizeParcelQuery(toDraft)
              ? placesEnabled
                ? 'Set To — parcel ID, Map pick, or Places'
                : 'Set To — paste a different parcel ID'
              : null}
        </p>
      )}

      {(localError || routeError) && (
        <p className="boot-error">{localError || routeError}</p>
      )}

      {routes && routes.options.length > 0 && active && (
        <div className="route-results">
          <div className="route-results-head">
            <p className="route-alts-title">
              {travelModeLabel(routes.travelMode)} routes
            </p>
            <span className="route-results-count">
              {routes.options.length} option
              {routes.options.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="route-alt-list">
            {routes.options.map((o) => {
              const selected = active.id === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  className={`route-alt-card ${selected ? 'active' : ''}`}
                  onClick={() => onActiveRouteId(o.id)}
                >
                  <div className="route-alt-top">
                    <strong>{o.label}</strong>
                    {selected && <span className="route-alt-pill">Active</span>}
                  </div>
                  <div className="route-alt-metrics">
                    <span>{formatMeters(o.distanceMeters)}</span>
                    <span aria-hidden>·</span>
                    <span>{formatDuration(o.durationSeconds)}</span>
                  </div>
                  <p className="route-alt-status">
                    {routeStatusLine(routes, o)}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="route-summary">
            <strong>{formatRouteSummary(active)}</strong>
            <span>
              {travelModeLabel(routes.travelMode)} ·{' '}
              {routeStatusLine(routes, active)}
            </span>
            {active.roadNames.length > 0 && (
              <span className="route-roads">
                Roads: {active.roadNames.join(' · ')}
              </span>
            )}
          </div>

          {canShare && (
            <div className="route-share-row">
              <button
                type="button"
                className="btn btn-compact"
                onClick={() => void handleShare()}
              >
                Share route
              </button>
            </div>
          )}
          {shareHint && <p className="muted small">{shareHint}</p>}
        </div>
      )}
    </section>
  );
}
