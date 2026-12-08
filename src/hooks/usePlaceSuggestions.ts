import { useEffect, useState } from 'react';
import { fetchPlaceSuggestions, type PlaceHit } from '../lib/googlePlaces';

export function usePlaceSuggestions(
  query: string,
  enabled: boolean,
  debounceMs = 280,
): { places: PlaceHit[]; loading: boolean } {
  const [places, setPlaces] = useState<PlaceHit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setPlaces([]);
      setLoading(false);
      return;
    }
    const q = query.trim();
    if (q.length < 2) {
      setPlaces([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const t = window.setTimeout(() => {
      void fetchPlaceSuggestions(q, { limit: 5 })
        .then((hits) => {
          if (!cancelled) setPlaces(hits);
        })
        .catch(() => {
          if (!cancelled) setPlaces([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, debounceMs);

    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [query, enabled, debounceMs]);

  return { places, loading };
}
