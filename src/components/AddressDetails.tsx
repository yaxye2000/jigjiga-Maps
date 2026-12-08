import { useMemo, useState } from 'react';
import { wgs84ToAdindan } from '../lib/adindan';
import {
  type AddressRecord,
  civicServicesForParcel,
  shortStreetAddress,
} from '../lib/addressModel';

type Tab = 'identity' | 'spatial' | 'services' | 'history';

type Props = {
  address: AddressRecord;
  onDirections: () => void;
  onClose: () => void;
  onZoom?: () => void;
  onMore?: () => void;
};

const TABS: { id: Tab; label: string }[] = [
  { id: 'identity', label: 'Identity' },
  { id: 'spatial', label: 'Spatial' },
  { id: 'services', label: 'Services' },
  { id: 'history', label: 'History' },
];

const IDENTITY_FIELDS = [
  { key: 'city', label: 'City' },
  { key: 'commune', label: 'Subcity' },
  { key: 'street', label: 'Street Name' },
  { key: 'blockNo', label: 'Block No' },
  { key: 'upi', label: 'Unique Parcel ID' },
  { key: 'owner', label: 'Owner' },
  { key: 'phone', label: 'Phone' },
  { key: 'landUse', label: 'Land Use' },
] as const;

const SERVICE_META: Record<
  string,
  { n: string; title: string }
> = {
  tax: { n: '01', title: 'Property tax' },
  permit: { n: '02', title: 'Building permit' },
  water: { n: '03', title: 'Water service' },
  waste: { n: '04', title: 'Waste collection' },
};

function dash(v: string | null | undefined): string {
  const t = (v ?? '').trim();
  return t || '—';
}

export function AddressDetails({
  address,
  onClose,
  onZoom,
}: Props) {
  const [tab, setTab] = useState<Tab>('identity');
  const street = shortStreetAddress(address);
  const landUseRaw = (address.detailLan || address.zone || '').trim();
  const landUse = landUseRaw.replace(/^([A-Za-z]+)(\d+)$/, '$1-$2') || landUseRaw;
  const badge = address.matched ? 'MATCHED' : address.status;
  const subtitle = address.matched
    ? 'Matched Dudahiddi registry parcel · searchable address'
    : 'Registry parcel · searchable address';

  const [easting, northing] = useMemo(
    () => wgs84ToAdindan(address.lng, address.lat),
    [address.lng, address.lat],
  );

  const services = useMemo(
    () => civicServicesForParcel(address.upi),
    [address.upi],
  );

  const values: Record<(typeof IDENTITY_FIELDS)[number]['key'], string> = {
    city: dash(address.city),
    commune: dash(address.commune),
    street,
    blockNo: dash(address.blockNo),
    upi: dash(address.upi),
    owner: dash(address.owner),
    phone: dash(address.phone),
    landUse: dash(landUse),
  };

  const searchBits = [
    address.fileNo || address.siteNo,
    address.blockNo ? `block ${address.blockNo}` : '',
    address.owner ? `owner ${address.owner}` : '',
  ].filter(Boolean);

  const zoom = () => onZoom?.();

  return (
    <article className="pai">
      <div className="pai-chrome">
        <p className="pai-product">Parcel &amp; Address Intelligence</p>
        <button
          type="button"
          className="pai-close"
          onClick={onClose}
          aria-label="Close details"
        >
          ×
        </button>
      </div>

      <div className="pai-tabs" role="tablist" aria-label="Parcel intelligence">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={tab === t.id ? 'active' : ''}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <header className="pai-hero">
        <div className="pai-hero-row">
          <h2>{street}</h2>
          <span className={`pai-badge ${address.matched ? 'ok' : ''}`}>
            {badge}
          </span>
        </div>
        <p className="pai-sub">{subtitle}</p>
      </header>

      {tab === 'identity' && (
        <div className="pai-body">
          <div className="pai-scroll">
            <ol className="pai-card pai-identity">
              {IDENTITY_FIELDS.map((field, i) => (
                <li key={field.key}>
                  <span className="pai-n">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="pai-k">{field.label}</span>
                  <strong className="pai-v">{values[field.key]}</strong>
                </li>
              ))}
            </ol>

            <div className="pai-search">
              Search:{' '}
              <strong>
                {searchBits.length ? searchBits.join(' · ') : address.upi}
              </strong>
            </div>

            <div className="pai-actions">
              <button
                type="button"
                className="pai-outline"
                onClick={() => setTab('spatial')}
              >
                Inspect geometry →
              </button>
              <button type="button" className="pai-cta" onClick={zoom}>
                ✦ Zoom to this address
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'spatial' && (
        <div className="pai-body">
          <div className="pai-scroll">
            <div className="pai-metric-grid">
              <div className="pai-metric">
                <span>Centroid — Easting (m)</span>
                <strong>{easting.toFixed(2)}</strong>
              </div>
              <div className="pai-metric">
                <span>Centroid — Northing (m)</span>
                <strong>{northing.toFixed(2)}</strong>
              </div>
              <div className="pai-metric wide">
                <span>Shape Area (m²)</span>
                <strong>
                  {address.shapeArea != null
                    ? `${address.shapeArea.toFixed(1)} m²`
                    : '—'}
                </strong>
              </div>
            </div>

            <div className="pai-card pai-meta">
              <div>
                <span>CRS</span>
                <strong>Adindan / UTM 38N (EPSG:20138)</strong>
              </div>
              <div>
                <span>Street association</span>
                <strong>{dash(address.streetId)}</strong>
              </div>
              <div>
                <span>Urban block</span>
                <strong>{dash(address.blockNo)}</strong>
              </div>
              <div>
                <span>Source land use</span>
                <strong>{dash(address.detailLan)}</strong>
              </div>
            </div>

            <div className="pai-actions">
              <button type="button" className="pai-cta" onClick={zoom}>
                ✦ Zoom to this address
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'services' && (
        <div className="pai-body">
          <div className="pai-scroll">
            <div className="pai-upi">
              <div>
                <span>Join key — Parcel UPI</span>
                <strong>{address.upi}</strong>
              </div>
              <span className="pai-live">LIVE LINK</span>
            </div>

            <p className="pai-section">Civic service links</p>
            <div className="pai-service-grid">
              {services.map((s) => {
                const meta = SERVICE_META[s.id];
                return (
                  <div key={s.id} className="pai-service">
                    <div className="pai-service-top">
                      <span className="pai-n">{meta.n}</span>
                      <span className={`pai-chip ${s.connected ? 'ok' : ''}`}>
                        {s.connected ? 'CONNECTED' : 'OFFLINE'}
                      </span>
                    </div>
                    <strong>{meta.title}</strong>
                    <span className="pai-service-ref">Account · {s.ref}</span>
                  </div>
                );
              })}
            </div>
            <p className="pai-note">
              All four civic systems are linked to this parcel UPI for registry
              operations.
            </p>
            <div className="pai-actions">
              <button type="button" className="pai-cta" onClick={zoom}>
                ✦ Zoom to this address
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="pai-body">
          <div className="pai-scroll">
          <div className="pai-history-head">
            <h4>Project workflow</h4>
            <p>From preparation to address use.</p>
          </div>
          <ol className="pai-steps">
            <li>
              <div className="pai-step-top">
                <span className="pai-n">01</span>
                <div>
                  <strong>Preparation</strong>
                  <p>Consultation and master plan</p>
                </div>
                <span className="pai-chip ok">DONE</span>
              </div>
            </li>
            <li>
              <div className="pai-step-top">
                <span className="pai-n">02</span>
                <div>
                  <strong>Organisation</strong>
                  <p>Quadrants and sectors</p>
                </div>
                <span className="pai-chip ok">DONE</span>
              </div>
            </li>
            <li>
              <div className="pai-step-top">
                <span className="pai-n">03</span>
                <div>
                  <strong>Collection</strong>
                  <p>GPS and mobile application</p>
                </div>
                <span className="pai-chip ok">DONE</span>
              </div>
            </li>
            <li>
              <div className="pai-step-top">
                <span className="pai-n">04</span>
                <div>
                  <strong>Identification</strong>
                  <p>Road classification and naming</p>
                </div>
                <span className="pai-chip ok">DONE</span>
              </div>
              <div className="pai-step-data">
                Nearest centerline — {street}
              </div>
            </li>
            <li>
              <div className="pai-step-top">
                <span className="pai-n">05</span>
                <div>
                  <strong>Numbering</strong>
                  <p>Blocks, buildings and plots</p>
                </div>
                <span className="pai-chip ok">DONE</span>
              </div>
              <div className="pai-step-data">
                {dash(address.blockNo)} · {address.upi}
              </div>
            </li>
            <li>
              <div className="pai-step-top">
                <span className="pai-n">06</span>
                <div>
                  <strong>Verification</strong>
                  <p>Data quality checks</p>
                </div>
                <span className="pai-chip ok">DONE</span>
              </div>
              <div className="pai-step-data">
                {address.status} — {address.matched ? 'MATCHED' : 'UNMATCHED'}
              </div>
            </li>
          </ol>
          </div>
        </div>
      )}
    </article>
  );
}
