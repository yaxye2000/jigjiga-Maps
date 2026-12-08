# Jigjiga Address Intelligence (Google Maps)

Municipal **CIVIS** parcel addressing on **Google Maps Platform**: satellite/hybrid display, registry search, and **Routes** destination between parcels.

## Responsibility split

| Concern | Owner |
|--------|--------|
| Official parcel IDs, owners, blocks, streets, boundaries | **Municipality / CIVIS** (local GeoJSON registry) |
| Base map + satellite tiles | **Google Maps JavaScript API** |
| Driving path From parcel → To parcel | **Google Routes API** |
| Premium commercial imagery | **Deferred** — probe MaxZoom in-app before buying |

Google never owns official addresses. Routes only receive WGS84 coordinates from selected CIVIS parcels.

## Prerequisites

1. Google Cloud project with **billing** enabled  
2. Enable APIs:
   - [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/)
   - [Routes API](https://developers.google.com/maps/documentation/routes/specify_location)
3. Create an API key and restrict by **HTTP referrer**
4. Node.js 20+ recommended

Pricing references: [Maps billing](https://developers.google.com/maps/billing-and-pricing/pricing) · [Routes usage](https://developers.google.com/maps/documentation/routes/usage-and-billing) · [FAQ](https://developers.google.com/maps/faq)

## Setup

```bash
cp .env.example .env
# Edit .env — set VITE_GOOGLE_MAPS_API_KEY

npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Local development |
| `npm run build` | Production typecheck + bundle |
| `npm run preview` | Preview production build |

## Data & CRS

- Source GIS is **Adindan / UTM zone 38N (EPSG:20138)** from the CIVIS pilot (`dudahid_matched.geojson.gz`, `centerline.geojson.gz`, `blocks.geojson.gz`).
- At load time the app **reprojects** geometries and parcel centroids to **WGS84** for Google Maps only.
- Exports note `source_crs: EPSG:20138` and use WGS84 coordinates for display interoperability.

## Key features

1. **Search** — parcel file #, UPI, owner, block, street (CIVIS index)  
2. **Inspector** — municipal identity / spatial fields  
3. **Destination** — From / To parcels via Google Routes polyline + distance/ETA  
4. **Layers** — parcels, roads, blocks, district outlines  
5. **District jump** — Dudahiddi, Qoordheere, Laaca, Garabcase, Kaaraamardha  
6. **Export** — CSV / GeoJSON of the municipal registry  
7. **MaxZoom probe** — evaluate Google satellite coverage before buying premium imagery ([MaxZoomService](https://developers.google.com/maps/documentation/javascript/maxzoom))

## Security checklist

- [ ] Never commit `.env` (gitignored)
- [ ] Restrict API key by referrer (`localhost` + production host)
- [ ] Enable only Maps JavaScript API + Routes API on the key
- [ ] Monitor quotas in Google Cloud Console

## Imagery decision gate

Use **Probe Google MaxZoom** in the left panel on sample parcels. Buy independent premium imagery **only after** reviewing those results (and optional offline image samples for the same locations).
