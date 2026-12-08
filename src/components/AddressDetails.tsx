import { useMemo, useState } from 'react';
import { wgs84ToAdindan } from '../lib/adindan';
import {
  type AddressRecord,
  civicServicesForParcel,
  shortStreetAddress,
} from '../lib/addressModel';
import { useI18n } from '../lib/LanguageContext';
import type { MessageKey } from '../lib/i18n';

type Tab = 'identity' | 'spatial' | 'services' | 'history';

type Props = {
  address: AddressRecord;
  onDirections: () => void;
  onClose: () => void;
  onZoom?: () => void;
  onMore?: () => void;
};

const TAB_KEYS: { id: Tab; labelKey: MessageKey }[] = [
  { id: 'identity', labelKey: 'tabIdentity' },
  { id: 'spatial', labelKey: 'tabSpatial' },
  { id: 'services', labelKey: 'tabServices' },
  { id: 'history', labelKey: 'tabHistory' },
];

const IDENTITY_FIELD_KEYS = [
  { key: 'city', labelKey: 'fieldCity' as const },
  { key: 'commune', labelKey: 'fieldSubcity' as const },
  { key: 'street', labelKey: 'fieldStreet' as const },
  { key: 'blockNo', labelKey: 'fieldBlock' as const },
  { key: 'upi', labelKey: 'fieldUpi' as const },
  { key: 'owner', labelKey: 'fieldOwner' as const },
  { key: 'phone', labelKey: 'fieldPhone' as const },
  { key: 'landUse', labelKey: 'fieldLandUse' as const },
] as const;

const SERVICE_KEYS: Record<string, { n: string; titleKey: MessageKey }> = {
  tax: { n: '01', titleKey: 'serviceTax' },
  permit: { n: '02', titleKey: 'servicePermit' },
  water: { n: '03', titleKey: 'serviceWater' },
  waste: { n: '04', titleKey: 'serviceWaste' },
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
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('identity');
  const street = shortStreetAddress(address);
  const landUseRaw = (address.detailLan || address.zone || '').trim();
  const landUse = landUseRaw.replace(/^([A-Za-z]+)(\d+)$/, '$1-$2') || landUseRaw;
  const badge = address.matched ? 'MATCHED' : address.status;
  const subtitle = address.matched
    ? t('matchedSubtitle')
    : t('parcelSubtitle');

  const [easting, northing] = useMemo(
    () => wgs84ToAdindan(address.lng, address.lat),
    [address.lng, address.lat],
  );

  const services = useMemo(
    () => civicServicesForParcel(address.upi),
    [address.upi],
  );

  const values: Record<(typeof IDENTITY_FIELD_KEYS)[number]['key'], string> = {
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
        <p className="pai-product">{t('paiProduct')}</p>
        <button
          type="button"
          className="pai-close"
          onClick={onClose}
          aria-label={t('closeDetails')}
        >
          ×
        </button>
      </div>

      <div className="pai-tabs" role="tablist" aria-label={t('paiProduct')}>
        {TAB_KEYS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? 'active' : ''}
            onClick={() => setTab(item.id)}
          >
            {t(item.labelKey)}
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
              {IDENTITY_FIELD_KEYS.map((field, i) => (
                <li key={field.key}>
                  <span className="pai-n">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="pai-k">{t(field.labelKey)}</span>
                  <strong className="pai-v">{values[field.key]}</strong>
                </li>
              ))}
            </ol>

            <div className="pai-search">
              {t('searchLabel')}{' '}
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
                {t('inspectGeometry')}
              </button>
              <button type="button" className="pai-cta" onClick={zoom}>
                {t('zoomAddress')}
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
                <span>{t('easting')}</span>
                <strong>{easting.toFixed(2)}</strong>
              </div>
              <div className="pai-metric">
                <span>{t('northing')}</span>
                <strong>{northing.toFixed(2)}</strong>
              </div>
              <div className="pai-metric wide">
                <span>{t('shapeArea')}</span>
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
                <span>{t('streetAssoc')}</span>
                <strong>{dash(address.streetId)}</strong>
              </div>
              <div>
                <span>{t('urbanBlock')}</span>
                <strong>{dash(address.blockNo)}</strong>
              </div>
              <div>
                <span>{t('sourceLandUse')}</span>
                <strong>{dash(address.detailLan)}</strong>
              </div>
            </div>

            <div className="pai-actions">
              <button type="button" className="pai-cta" onClick={zoom}>
                {t('zoomAddress')}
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
                <span>{t('joinKey')}</span>
                <strong>{address.upi}</strong>
              </div>
              <span className="pai-live">{t('liveLink')}</span>
            </div>

            <p className="pai-section">{t('civicLinks')}</p>
            <div className="pai-service-grid">
              {services.map((s) => {
                const meta = SERVICE_KEYS[s.id];
                return (
                  <div key={s.id} className="pai-service">
                    <div className="pai-service-top">
                      <span className="pai-n">{meta.n}</span>
                      <span className={`pai-chip ${s.connected ? 'ok' : ''}`}>
                        {s.connected ? t('connected') : t('offline')}
                      </span>
                    </div>
                    <strong>{t(meta.titleKey)}</strong>
                    <span className="pai-service-ref">
                      {t('account', { ref: s.ref })}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="pai-note">{t('servicesNote')}</p>
            <div className="pai-actions">
              <button type="button" className="pai-cta" onClick={zoom}>
                {t('zoomAddress')}
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="pai-body">
          <div className="pai-scroll">
          <div className="pai-history-head">
            <h4>{t('projectWorkflow')}</h4>
            <p>{t('workflowLead')}</p>
          </div>
          <ol className="pai-steps">
            <li>
              <div className="pai-step-top">
                <span className="pai-n">01</span>
                <div>
                  <strong>{t('stepPrep')}</strong>
                  <p>{t('stepPrepDesc')}</p>
                </div>
                <span className="pai-chip ok">{t('done')}</span>
              </div>
            </li>
            <li>
              <div className="pai-step-top">
                <span className="pai-n">02</span>
                <div>
                  <strong>{t('stepOrg')}</strong>
                  <p>{t('stepOrgDesc')}</p>
                </div>
                <span className="pai-chip ok">{t('done')}</span>
              </div>
            </li>
            <li>
              <div className="pai-step-top">
                <span className="pai-n">03</span>
                <div>
                  <strong>Collection</strong>
                  <p>GPS and mobile application</p>
                </div>
                <span className="pai-chip ok">{t('done')}</span>
              </div>
            </li>
            <li>
              <div className="pai-step-top">
                <span className="pai-n">04</span>
                <div>
                  <strong>Identification</strong>
                  <p>Road classification and naming</p>
                </div>
                <span className="pai-chip ok">{t('done')}</span>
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
                <span className="pai-chip ok">{t('done')}</span>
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
                <span className="pai-chip ok">{t('done')}</span>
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
