import type { AddressRecord } from '../lib/addressModel';
import { shortStreetAddress } from '../lib/addressModel';

type Tab = 'identity' | 'spatial' | 'services' | 'history';

type Props = {
  address: AddressRecord | null;
  tab: Tab;
  onTab: (t: Tab) => void;
};

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="fact">
      <span>{k}</span>
      <strong>{v || '—'}</strong>
    </div>
  );
}

export function InspectorPanel({ address, tab, onTab }: Props) {
  const tabs: { id: Tab; label: string }[] = [
    { id: 'identity', label: 'Identity' },
    { id: 'spatial', label: 'Spatial' },
    { id: 'services', label: 'Services' },
    { id: 'history', label: 'History' },
  ];

  return (
    <aside className="panel inspector">
      <header className="inspector-head">
        <p className="panel-kicker">Parcel intelligence</p>
        {address?.matched && <span className="badge badge-ok">Matched</span>}
        <h2>{address ? shortStreetAddress(address) : 'Select a parcel'}</h2>
        {address && (
          <p className="muted small">
            {address.upi}
            {address.owner ? ` · ${address.owner}` : ''}
          </p>
        )}
      </header>

      <div className="tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tab === t.id ? 'active' : ''}
            onClick={() => onTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!address ? (
        <div className="inspector-empty">
          <strong>No parcel selected</strong>
          <p className="muted small">
            Search the registry or click a matched parcel on the map to inspect
            identity, spatial, and history records.
          </p>
        </div>
      ) : tab === 'identity' ? (
        <div className="facts">
          <Row k="City" v={address.city} />
          <Row k="Subcity" v={address.commune} />
          <Row k="Street name" v={shortStreetAddress(address)} />
          <Row k="Block no" v={address.blockNo} />
          <Row k="Unique Parcel ID" v={address.upi} />
          <Row k="Owner" v={address.owner} />
          <Row k="Land use" v={address.zone} />
          <Row k="File #" v={address.fileNo} />
        </div>
      ) : tab === 'spatial' ? (
        <div className="facts">
          <Row k="Latitude" v={address.lat.toFixed(6)} />
          <Row k="Longitude" v={address.lng.toFixed(6)} />
          <Row
            k="Area (m²)"
            v={address.shapeArea != null ? address.shapeArea.toFixed(1) : '—'}
          />
          <Row k="Display CRS" v="WGS84 (EPSG:4326)" />
          <Row k="Source CRS" v="Adindan / UTM 38N (EPSG:20138)" />
          <Row k="Status" v={address.status} />
        </div>
      ) : tab === 'services' ? (
        <div className="inspector-empty">
          <strong>Services offline</strong>
          <p className="muted small">
            Civic service APIs are not connected. The municipal CIVIS registry
            remains the system of record.
          </p>
        </div>
      ) : (
        <div className="facts">
          <Row k="Issue" v={address.issue} />
          <Row k="Matched extract" v={address.matched ? 'Yes' : 'No'} />
          <Row k="OBJECTID" v={String(address.objectId)} />
        </div>
      )}
    </aside>
  );
}
