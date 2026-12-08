import { adindanToWgs84 } from './adindan';

export type OrthoOverlay = {
  id: string;
  url: string;
  /** Leaflet LatLngBounds corners: southwest, northeast */
  bounds: [[number, number], [number, number]];
};

type RawTile = {
  id: string;
  url: string;
  west: number;
  east: number;
  south: number;
  north: number;
};

/**
 * CIVIS neighborhood orthophotos (Adindan metres) → WGS84 ImageOverlay specs.
 * Served from /ortho via junction to the sibling jigjiga public/ortho folder.
 */
export const CIVIS_ORTHO_OVERLAYS: OrthoOverlay[] = (
  [
    {
      id: 'Dudahiddi',
      url: '/ortho/Dudahiddi.webp',
      west: 249834.653,
      east: 258390.781,
      south: 1034193.481,
      north: 1041076.52,
    },
    {
      id: 'Qoordheere',
      url: '/ortho/Qoordheere.webp',
      west: 255292.765,
      east: 265140.629,
      south: 1034169.74,
      north: 1043198.455,
    },
    {
      id: 'Laaca',
      url: '/ortho/Laaca.webp',
      west: 258883.525,
      east: 272127.89,
      south: 1030460.123,
      north: 1041957.337,
    },
    {
      id: 'Garabcase',
      url: '/ortho/Garabcase.webp',
      west: 257740.807,
      east: 268380.795,
      south: 1027516.5,
      north: 1034193.631,
    },
    {
      id: 'Kaaraamardha',
      url: '/ortho/Kaaraamardha.webp',
      west: 249902.442,
      east: 259083.161,
      south: 1027311.339,
      north: 1035983.188,
    },
  ] satisfies RawTile[]
).map((t) => {
  const [westLng, southLat] = adindanToWgs84(t.west, t.south);
  const [eastLng, northLat] = adindanToWgs84(t.east, t.north);
  return {
    id: t.id,
    url: t.url,
    bounds: [
      [southLat, westLng],
      [northLat, eastLng],
    ] as [[number, number], [number, number]],
  };
});
