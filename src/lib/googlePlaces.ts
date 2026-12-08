export type PlaceHit = {
  id: string;
  label: string;
  secondary: string;
  lat: number;
  lng: number;
};

type PredictionLike = {
  place_id?: string;
  description?: string;
  structured_formatting?: {
    main_text?: string;
    secondary_text?: string;
  };
};

const JIGJIGA_BIAS = { lat: 9.35, lng: 42.8 };

/**
 * Places Autocomplete for Jigjiga — uses Places API (New) when available,
 * with AutocompleteService fallback for broader key compatibility.
 */
export async function fetchPlaceSuggestions(
  input: string,
  opts?: { limit?: number },
): Promise<PlaceHit[]> {
  const q = input.trim();
  if (q.length < 2) return [];
  if (typeof google === 'undefined' || !google.maps) return [];

  const limit = opts?.limit ?? 5;
  await google.maps.importLibrary('places');

  // Places API (New)
  const AutocompleteSuggestion = (
    google.maps.places as unknown as {
      AutocompleteSuggestion?: {
        fetchAutocompleteSuggestions: (req: Record<string, unknown>) => Promise<{
          suggestions: Array<{
            placePrediction?: {
              placeId?: string;
              text?: { text?: string };
              mainText?: { text?: string };
              secondaryText?: { text?: string };
              toPlace: () => {
                fetchFields: (req: {
                  fields: string[];
                }) => Promise<void>;
                location?: google.maps.LatLng | null;
                displayName?: string | null;
                formattedAddress?: string | null;
                id?: string | null;
              };
            };
          }>;
        }>;
      };
      AutocompleteSessionToken?: new () => unknown;
    }
  ).AutocompleteSuggestion;

  if (AutocompleteSuggestion?.fetchAutocompleteSuggestions) {
    try {
      const Token = (
        google.maps.places as unknown as {
          AutocompleteSessionToken: new () => unknown;
        }
      ).AutocompleteSessionToken;
      const { suggestions } =
        await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: q,
          includedRegionCodes: ['et'],
          locationBias: {
            circle: {
              center: JIGJIGA_BIAS,
              radius: 25000,
            },
          },
          ...(Token ? { sessionToken: new Token() } : {}),
        });

      const out: PlaceHit[] = [];
      for (const s of suggestions.slice(0, limit)) {
        const pred = s.placePrediction;
        if (!pred) continue;
        const place = pred.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'id'],
        });
        const loc = place.location;
        if (!loc) continue;
        const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
        const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        out.push({
          id: String(place.id ?? pred.placeId ?? `${lat},${lng}`),
          label:
            place.displayName ||
            pred.mainText?.text ||
            pred.text?.text ||
            'Place',
          secondary:
            place.formattedAddress ||
            pred.secondaryText?.text ||
            pred.text?.text ||
            '',
          lat,
          lng,
        });
      }
      if (out.length) return out;
    } catch {
      /* fall through to legacy */
    }
  }

  // Legacy AutocompleteService
  const service = new google.maps.places.AutocompleteService();
  const predictions = await new Promise<PredictionLike[]>((resolve) => {
    service.getPlacePredictions(
      {
        input: q,
        componentRestrictions: { country: 'et' },
        location: new google.maps.LatLng(JIGJIGA_BIAS.lat, JIGJIGA_BIAS.lng),
        radius: 25000,
      },
      (res, status) => {
        if (
          status !== google.maps.places.PlacesServiceStatus.OK ||
          !res?.length
        ) {
          resolve([]);
          return;
        }
        resolve(res as PredictionLike[]);
      },
    );
  });

  const detailsService = new google.maps.places.PlacesService(
    document.createElement('div'),
  );

  const out: PlaceHit[] = [];
  for (const p of predictions.slice(0, limit)) {
    if (!p.place_id) continue;
    const details = await new Promise<google.maps.places.PlaceResult | null>(
      (resolve) => {
        detailsService.getDetails(
          {
            placeId: p.place_id!,
            fields: ['geometry', 'name', 'formatted_address', 'place_id'],
          },
          (place, status) => {
            if (
              status !== google.maps.places.PlacesServiceStatus.OK ||
              !place?.geometry?.location
            ) {
              resolve(null);
              return;
            }
            resolve(place);
          },
        );
      },
    );
    if (!details?.geometry?.location) continue;
    const loc = details.geometry.location;
    out.push({
      id: details.place_id || p.place_id,
      label:
        details.name ||
        p.structured_formatting?.main_text ||
        p.description ||
        'Place',
      secondary:
        details.formatted_address ||
        p.structured_formatting?.secondary_text ||
        p.description ||
        '',
      lat: loc.lat(),
      lng: loc.lng(),
    });
  }
  return out;
}

export function googleMapsDirUrl(
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number },
  mode: 'car' | 'walk' = 'car',
): string {
  return (
    `https://www.google.com/maps/dir/?api=1` +
    `&origin=${origin.lat},${origin.lng}` +
    `&destination=${destination.lat},${destination.lng}` +
    `&travelmode=${mode === 'walk' ? 'walking' : 'driving'}`
  );
}

export function googleMapsPlaceUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}
