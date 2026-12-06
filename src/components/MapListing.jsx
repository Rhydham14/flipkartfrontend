import { useEffect, useMemo, useState } from 'react';
import { api, inr } from '../api';
import Icon from './icons.jsx';
import { ErrorBox, Thumb, useAction } from './ui.jsx';

const GST = ['GST_0', 'GST_3', 'GST_5', 'GST_12', 'GST_18', 'GST_28'];
const blank = {
  sku: '', mrp: '', sellingPrice: '', stock: '', listingStatus: 'ACTIVE',
  hsn: '', taxCode: 'GST_18',
  pkgName: '', length: '', breadth: '', height: '', weight: '', fragile: false,
  local: 0, zonal: 0, national: 0, dispatchSla: 48,
  manufacturer: '', packer: '', country: 'IN',
  locationId: '', fulfillmentProfile: 'NON_FBF', shippingProvider: 'FLIPKART', procurementType: 'REGULAR',
};

// Sell an existing Flipkart product: look it up by FSN, add your own price/stock/shipping details, create the listing.
export default function MapListing({ onClose, onCreated, initialFsn = '' }) {
  const [fsn, setFsn] = useState(initialFsn);
  const [found, setFound] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [copyFrom, setCopyFrom] = useState('');
  const [f, setF] = useState(blank);
  const find = useAction();
  const create = useAction();
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => { api('/mapping/templates').then(setTemplates).catch(() => {}); }, []);
  // Opened from a task: look the product up straight away.
  useEffect(() => { if (initialFsn) find.run(async () => setFound(await api('/mapping/lookup?fsn=' + encodeURIComponent(initialFsn)))); }, []);

  const lookup = () =>
    find.run(async () => {
      setFound(null);
      setFound(await api('/mapping/lookup?fsn=' + encodeURIComponent(fsn.trim())));
    });

  // Copy tax, shipping, box size and so on from one of your own listings.
  const apply = (sku) => {
    setCopyFrom(sku);
    const t = templates.find((x) => x.sku === sku)?.template;
    if (!t) return;
    setF((x) => ({
      ...x,
      hsn: t.hsn || x.hsn, taxCode: t.taxCode || x.taxCode,
      length: t.package.length ?? x.length, breadth: t.package.breadth ?? x.breadth,
      height: t.package.height ?? x.height, weight: t.package.weight ?? x.weight, fragile: t.package.fragile,
      local: t.shipping.local, zonal: t.shipping.zonal, national: t.shipping.national, dispatchSla: t.dispatchSla,
      manufacturer: t.manufacturer || x.manufacturer, packer: t.packer || x.packer, country: t.country || 'IN',
      locationId: t.locationId || x.locationId, fulfillmentProfile: t.fulfillmentProfile, shippingProvider: t.shippingProvider, procurementType: t.procurementType,
    }));
  };

  const ready = found?.found && !found.alreadyMapped;
  const missing = useMemo(() => {
    const m = [];
    if (!f.sku.trim()) m.push('your SKU');
    if (!(Number(f.mrp) > 0)) m.push('MRP');
    if (!(Number(f.sellingPrice) > 0)) m.push('selling price');
    if (f.stock === '' || Number(f.stock) < 0) m.push('stock');
    if (!/^\d{4,8}$/.test(String(f.hsn))) m.push('HSN code');
    if (!f.pkgName.trim() || !(Number(f.length) > 0) || !(Number(f.breadth) > 0) || !(Number(f.height) > 0) || !(Number(f.weight) > 0)) m.push('package size and weight');
    if (!f.manufacturer.trim() || !f.packer.trim()) m.push('manufacturer and packer');
    if (!f.locationId.trim()) m.push('location (copy settings from a product)');
    return m;
  }, [f]);

  const submit = () => {
    const body = {
      sku: f.sku.trim(), fsn: found.fsn, mrp: f.mrp, sellingPrice: f.sellingPrice, stock: f.stock, listingStatus: f.listingStatus,
      hsn: f.hsn, taxCode: f.taxCode, dispatchSla: f.dispatchSla,
      shipping: { local: f.local, zonal: f.zonal, national: f.national },
      package: { name: f.pkgName, length: f.length, breadth: f.breadth, height: f.height, weight: f.weight, fragile: f.fragile },
      manufacturer: f.manufacturer, packer: f.packer, country: f.country,
      locationId: f.locationId, fulfillmentProfile: f.fulfillmentProfile, shippingProvider: f.shippingProvider, procurementType: f.procurementType,
    };
    const ok = confirm(
      `Create a LIVE listing on Flipkart?\n\n${found.title}\nFSN: ${found.fsn}\nYour SKU: ${body.sku}\nMRP ₹${f.mrp}, selling price ₹${f.sellingPrice}, stock ${f.stock}\nStatus: ${f.listingStatus === 'ACTIVE' ? 'Live' : 'Not live'}`
    );
    if (!ok) return;
    create.run(async () => {
      await api('/mapping/create', { method: 'POST', body });
      onCreated(`Listing created for ${body.sku}. It can take a few minutes to go live on Flipkart.`);
    });
  };

  const num = (k, props = {}) => <input type="number" min="0" step="any" value={f[k]} onChange={(e) => set(k, e.target.value)} {...props} />;

  return (
    <div className="drawer-bg" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>Map a new listing</h3><button onClick={onClose}>Close</button></div>
        <p className="muted small">Sell a product that already exists on Flipkart. Enter its FSN (the product code) or paste its Flipkart link, then add your own price, stock and shipping details.</p>

        <div className="card">
          <b>1. Find the product</b>
          <div className="row" style={{ marginTop: 8 }}>
            <input className="grow" placeholder="FSN (e.g. CCPHT5G5VKNXUNNG) or Flipkart link" value={fsn} onChange={(e) => setFsn(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && fsn.trim() && lookup()} />
            <button className="primary" disabled={find.busy || !fsn.trim()} onClick={lookup}>{find.busy ? 'Looking…' : 'Look up'}</button>
          </div>
          <ErrorBox error={find.error} />
          {found && !found.found && <div className="errbox">{found.unreachable ? 'Could not reach Flipkart. Try again in a moment.' : 'No Flipkart product was found for this FSN. Check the code or paste the product link.'}</div>}
          {found?.found && (
            <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start', marginTop: 8 }}>
              <Thumb src={found.image} size={72} />
              <div>
                <b>{found.title}</b>
                <div className="muted small">FSN {found.fsn}{found.price ? ` · Flipkart shows ${inr(found.price)}` : ''}{found.rating ? ` · ${found.rating}★ (${found.ratingCount})` : ''}</div>
                {(found.vertical || found.categoryPath) && (
                  <div className="muted small" style={{ marginTop: 2 }}>
                    {found.vertical && <span className="tag info" style={{ marginRight: 6 }}>{found.vertical}</span>}
                    {found.categoryPath}
                  </div>
                )}
                {found.url && <a className="small" href={found.url} target="_blank" rel="noreferrer">Open on Flipkart</a>}
              </div>
            </div>
          )}
          {found?.alreadyMapped && <div className="errbox">You already sell this product as “{found.alreadyMapped.sku}”. Edit that listing in My Products instead.</div>}
        </div>

        {ready && (
          <>
            <div className="card">
              <b>2. Start from one of your products (optional)</b>
              <p className="muted small">Copies tax, shipping, package size, location and so on, so you only change what is different.</p>
              <select value={copyFrom} onChange={(e) => apply(e.target.value)}>
                <option value="">Choose a product…</option>
                {templates.map((t) => <option key={t.sku} value={t.sku}>{t.title.slice(0, 60)} ({t.sku})</option>)}
              </select>
            </div>

            <div className="card">
              <b>3. Your listing</b>
              <label>Your SKU (your own code for this product)</label>
              <input value={f.sku} onChange={(e) => set('sku', e.target.value)} placeholder="e.g. clips-02" />
              <div className="row" style={{ marginTop: 6 }}>
                <div className="grow"><label>MRP (₹)</label>{num('mrp')}</div>
                <div className="grow"><label>Your selling price (₹)</label>{num('sellingPrice')}</div>
                <div className="grow"><label>Stock</label>{num('stock', { step: 1 })}</div>
              </div>
              <label>Visibility</label>
              <select value={f.listingStatus} onChange={(e) => set('listingStatus', e.target.value)}>
                <option value="ACTIVE">Live on Flipkart</option>
                <option value="INACTIVE">Not live (create it switched off)</option>
              </select>
              <div className="row" style={{ marginTop: 6 }}>
                <div className="grow"><label>GST rate</label>
                  <select value={f.taxCode} onChange={(e) => set('taxCode', e.target.value)}>{GST.map((g) => <option key={g} value={g}>{g.replace('GST_', '')}%</option>)}</select>
                </div>
                <div className="grow"><label>HSN code</label><input value={f.hsn} onChange={(e) => set('hsn', e.target.value.replace(/\D/g, ''))} placeholder="4 to 8 digits" /></div>
              </div>
            </div>

            <div className="card">
              <b>4. Package and shipping</b>
              <label>Package name</label>
              <input value={f.pkgName} onChange={(e) => set('pkgName', e.target.value)} placeholder="e.g. clips-02 box" />
              <div className="row" style={{ marginTop: 6 }}>
                <div className="grow"><label>Length (cm)</label>{num('length')}</div>
                <div className="grow"><label>Breadth (cm)</label>{num('breadth')}</div>
                <div className="grow"><label>Height (cm)</label>{num('height')}</div>
                <div className="grow"><label>Weight (kg)</label>{num('weight')}</div>
              </div>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={f.fragile} onChange={(e) => set('fragile', e.target.checked)} /> Fragile</label>
              <div className="row" style={{ marginTop: 6 }}>
                <div className="grow"><label>Shipping fee: local (₹)</label>{num('local')}</div>
                <div className="grow"><label>Zonal (₹)</label>{num('zonal')}</div>
                <div className="grow"><label>National (₹)</label>{num('national')}</div>
              </div>
              <label>Hours you need to dispatch</label>
              {num('dispatchSla', { step: 1 })}
              <div className="row" style={{ marginTop: 6 }}>
                <div className="grow"><label>Manufacturer</label><input value={f.manufacturer} onChange={(e) => set('manufacturer', e.target.value)} /></div>
                <div className="grow"><label>Packer</label><input value={f.packer} onChange={(e) => set('packer', e.target.value)} /></div>
                <div style={{ width: 80 }}><label>Country</label><input value={f.country} onChange={(e) => set('country', e.target.value.toUpperCase())} maxLength={2} /></div>
              </div>
              <details style={{ marginTop: 8 }}>
                <summary>More settings</summary>
                <label>Stock location ID</label>
                <input className="mono" value={f.locationId} onChange={(e) => set('locationId', e.target.value)} />
                <div className="row" style={{ marginTop: 6 }}>
                  <div className="grow"><label>Fulfilment</label><select value={f.fulfillmentProfile} onChange={(e) => set('fulfillmentProfile', e.target.value)}>{['NON_FBF', 'FBF_LITE', 'FBF'].map((x) => <option key={x}>{x}</option>)}</select></div>
                  <div className="grow"><label>Shipping by</label><select value={f.shippingProvider} onChange={(e) => set('shippingProvider', e.target.value)}>{['FLIPKART', 'SELLER', 'FLIPKART_SELLER'].map((x) => <option key={x}>{x}</option>)}</select></div>
                  <div className="grow"><label>Procurement</label><select value={f.procurementType} onChange={(e) => set('procurementType', e.target.value)}>{['REGULAR', 'EXPRESS', 'MADE_TO_ORDER', 'DOMESTIC'].map((x) => <option key={x}>{x}</option>)}</select></div>
                </div>
              </details>
            </div>

            <ErrorBox error={create.error} />
            {missing.length > 0 && <p className="muted small">Still needed: {missing.join(', ')}.</p>}
            <button className="primary" style={{ width: '100%' }} disabled={create.busy || missing.length > 0} onClick={submit}>
              <Icon name="plus" size={16} /> {create.busy ? 'Creating on Flipkart…' : 'Create listing'}
            </button>
            <p className="muted small">This creates a real listing on your Flipkart account. Flipkart checks it and tells you if anything is wrong.</p>
          </>
        )}
      </div>
    </div>
  );
}
