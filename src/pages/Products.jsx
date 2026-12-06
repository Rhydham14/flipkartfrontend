import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, dt, inr } from '../api';
import { Empty, ErrorBox, Thumb, useAction } from '../components/ui.jsx';
import Icon from '../components/icons.jsx';
import MapListing from '../components/MapListing.jsx';

const LISTING = {
  ACTIVE: ['Live on Flipkart', 'ok'],
  INACTIVE: ['Not live', 'late'],
};
const label = (s) => LISTING[s] || [String(s || 'Unknown').replace(/_/g, ' ').toLowerCase(), 'soon'];

export default function Products({ refreshKey }) {
  const [data, setData] = useState({ rows: [], statuses: [], verticals: [] });
  const [status, setStatus] = useState('');
  const [vertical, setVertical] = useState('');
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [sp, setSp] = useSearchParams();
  const [mapFsn, setMapFsn] = useState('');
  // A task can send you here with ?map=<FSN> to start mapping that product, or ?q=<sku>.
  useEffect(() => {
    const f = sp.get('map');
    const qParam = sp.get('q');
    if (f) { setMapFsn(f); setMapOpen(true); setSp({}, { replace: true }); }
    else if (qParam) { setQ(qParam); setSp({}, { replace: true }); }
  }, [sp]);
  const [done, setDone] = useState(null);
  const load = useAction();
  const reload = () =>
    load.run(async () => setData(await api('/products?' + new URLSearchParams({ ...(status && { status }), ...(vertical && { vertical }), ...(q && { q }) }))));
  useEffect(() => { reload(); }, [status, vertical, q, refreshKey]);

  const [sort, setSort] = useState({ key: 'title', dir: 'asc' });
  const [f, setF] = useState({ stock: '', traffic: '', sold: '', minImp: '', minClicks: '' });
  const setFilter = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const filtersOn = Object.values(f).some(Boolean);

  const ctr = (p) => (p.traffic?.impressions ? (p.traffic.clicks / p.traffic.impressions) * 100 : null);
  const VALUE = {
    title: (p) => (p.title || '').toLowerCase(),
    status: (p) => p.status || '',
    sellingPrice: (p) => p.sellingPrice,
    mrp: (p) => p.mrp,
    stock: (p) => p.stock,
    impressions: (p) => p.traffic?.impressions,
    clicks: (p) => p.traffic?.clicks,
    ctr,
    addToCart: (p) => p.traffic?.addToCart,
    orders: (p) => p.orders,
    units: (p) => p.units,
    revenue: (p) => p.revenue,
    vertical: (p) => (p.vertical || '').toLowerCase(),
    lastOrder: (p) => (p.lastOrder ? new Date(p.lastOrder).getTime() : null),
  };

  const rows = useMemo(() => {
    const imp = (p) => p.traffic?.impressions || 0, clk = (p) => p.traffic?.clicks || 0;
    const out = data.rows.filter((p) =>
      (f.stock === 'low' ? p.stock > 0 && p.stock <= 10 : f.stock === 'out' ? !p.stock : true) &&
      (f.traffic === 'has' ? imp(p) > 0 : f.traffic === 'none' ? imp(p) === 0 : f.traffic === 'nosales' ? clk(p) > 0 && !p.units : true) &&
      (f.sold === 'sold' ? p.units > 0 : f.sold === 'unsold' ? !p.units : true) &&
      (!f.minImp || imp(p) >= Number(f.minImp)) &&
      (!f.minClicks || clk(p) >= Number(f.minClicks)));
    const get = VALUE[sort.key], m = sort.dir === 'asc' ? 1 : -1;
    // products with no value (e.g. no traffic data) always go last
    return out.sort((a, b) => {
      const x = get(a), y = get(b);
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * m;
    });
  }, [data.rows, f, sort]);

  const Th = ({ k, children }) => (
    <th className="sortable" style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => setSort((s) => ({ key: k, dir: s.key === k && s.dir === 'desc' ? 'asc' : 'desc' }))}>
      {children}{sort.key === k ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
    </th>
  );

  const total = data.statuses.reduce((a, s) => a + s.count, 0);
  return (
    <>
      <div className="row between">
        <h2>My Products</h2>
        <button className="primary" onClick={() => { setDone(null); setMapOpen(true); }}><Icon name="plus" size={16} /> Map listing</button>
      </div>
      <p className="muted">Every listing in your Flipkart catalogue. Click “Edit” to change price, stock or turn a product on or off.</p>
      <div className="row tabs">
        <button className={!status ? 'primary' : ''} onClick={() => setStatus('')}>All ({total})</button>
        {data.statuses.map((s) => (
          <button key={s.status} className={status === s.status ? 'primary' : ''} onClick={() => setStatus(s.status)}>
            {label(s.status)[0]} ({s.count})
          </button>
        ))}
      </div>
      <input className="search" placeholder="Search by product name or SKU" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="row" style={{ alignItems: 'center' }}>
        <select aria-label="Sort by" value={sort.key} onChange={(e) => setSort((s) => ({ ...s, key: e.target.value }))}>
          <option value="title">Sort: Name</option>
          {data.hasTraffic && <>
            <option value="impressions">Sort: Impressions</option>
            <option value="clicks">Sort: Clicks</option>
            <option value="ctr">Sort: Click rate (CTR)</option>
            <option value="addToCart">Sort: Add to cart</option>
          </>}
          <option value="orders">Sort: Orders</option>
          <option value="units">Sort: Units sold</option>
          <option value="revenue">Sort: Sales (₹)</option>
          <option value="vertical">Sort: Vertical</option>
          <option value="stock">Sort: Stock</option>
          <option value="sellingPrice">Sort: Your price</option>
          <option value="lastOrder">Sort: Last order</option>
        </select>
        <button onClick={() => setSort((s) => ({ ...s, dir: s.dir === 'asc' ? 'desc' : 'asc' }))}>{sort.dir === 'asc' ? '▲ Low to high' : '▼ High to low'}</button>
        {(data.verticals?.length > 0) && (
          <select aria-label="Vertical filter" value={vertical} onChange={(e) => setVertical(e.target.value)}>
            <option value="">All verticals</option>
            {data.verticals.map((v) => (
              <option key={v.vertical} value={v.vertical}>{v.vertical} ({v.count})</option>
            ))}
          </select>
        )}
        <select aria-label="Stock filter" value={f.stock} onChange={setFilter('stock')}>
          <option value="">Any stock</option><option value="low">Low stock (1–10)</option><option value="out">Out of stock</option>
        </select>
        <select aria-label="Sales filter" value={f.sold} onChange={setFilter('sold')}>
          <option value="">Sold or not</option><option value="sold">Has sales</option><option value="unsold">No sales</option>
        </select>
        {data.hasTraffic && <>
          <select aria-label="Traffic filter" value={f.traffic} onChange={setFilter('traffic')}>
            <option value="">Any traffic</option><option value="has">Has impressions</option><option value="none">No impressions</option><option value="nosales">Clicks but no sales</option>
          </select>
          <input type="number" min="0" style={{ width: 130 }} placeholder="Min impressions" value={f.minImp} onChange={setFilter('minImp')} />
          <input type="number" min="0" style={{ width: 110 }} placeholder="Min clicks" value={f.minClicks} onChange={setFilter('minClicks')} />
        </>}
        {filtersOn && <button onClick={() => { setF({ stock: '', traffic: '', sold: '', minImp: '', minClicks: '' }); setVertical(''); }}>Clear filters</button>}
        <span className="muted small">Showing {rows.length} of {data.rows.length}</span>
      </div>
      {done && <div className="okbox">{done}</div>}
      <ErrorBox error={load.error} />
      <div className="card">
        <table>
          <thead><tr><Th k="title">Product</Th><Th k="status">Status</Th><Th k="sellingPrice">Your price</Th><Th k="mrp">MRP</Th><Th k="stock">Stock</Th>{data.hasTraffic && <><Th k="impressions">Impressions</Th><Th k="clicks">Clicks</Th><Th k="ctr">CTR</Th><Th k="addToCart">Add to cart</Th></>}<Th k="orders">Orders</Th><Th k="units">Sold</Th><Th k="revenue">Sales</Th><Th k="lastOrder">Last order</Th><th></th></tr></thead>
          <tbody>
            {rows.map((p) => {
              const st = label(p.status);
              const low = p.status === 'ACTIVE' && p.stock <= 10;
              return (
                <tr key={p.sku}>
                  <td>
                    <div className="row" style={{ flexWrap: 'nowrap', marginBottom: 0 }}>
                      <Thumb src={p.imageUrl} size={52} />
                      <div>
                        {p.url ? <a href={p.url} target="_blank" rel="noreferrer">{p.title}</a> : p.title}
                        <div className="muted small">{p.sku}</div>
                        {(p.vertical || p.categoryPath) && (
                          <div className="muted small" style={{ marginTop: 2 }}>
                            {p.vertical && <span className="tag info" style={{ marginRight: 6 }}>{p.vertical}</span>}
                            {p.categoryPath}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td><span className={'tag ' + st[1]}>{st[0]}</span></td>
                  <td>{inr(p.sellingPrice)}</td>
                  <td>{inr(p.mrp)}</td>
                  <td className={low ? 'err' : ''}>{low ? `${p.stock} – low` : p.stock}</td>
                  {data.hasTraffic && (
                    <>
                      <td>{p.traffic?.impressions?.toLocaleString('en-IN') ?? '—'}</td>
                      <td>{p.traffic?.clicks?.toLocaleString('en-IN') ?? '—'}</td>
                      <td>{ctr(p) === null ? '—' : ctr(p).toFixed(1) + '%'}</td>
                      <td>{p.traffic?.addToCart?.toLocaleString('en-IN') ?? '—'}</td>
                    </>
                  )}
                  <td>{p.orders || 0}</td>
                  <td>{p.units}</td>
                  <td>{inr(p.revenue)}</td>
                  <td>{p.lastOrder ? dt(p.lastOrder) : '—'}</td>
                  <td><button onClick={() => { setDone(null); setEdit(p); }}>Edit</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length && !load.busy && <Empty>{data.rows.length ? 'No products match these filters.' : 'No products found.'}</Empty>}
      </div>
      {mapOpen && <MapListing key={mapFsn} initialFsn={mapFsn} onClose={() => { setMapOpen(false); setMapFsn(''); }} onCreated={(msg) => { setMapOpen(false); setDone(msg); reload(); }} />}
      {edit && <Editor p={edit} onClose={() => setEdit(null)} onSaved={(msg) => { setEdit(null); setDone(msg); reload(); }} />}
    </>
  );
}

function Editor({ p, onClose, onSaved }) {
  const [mrp, setMrp] = useState(p.mrp ?? '');
  const [sp, setSp] = useState(p.sellingPrice ?? '');
  const [stock, setStock] = useState(p.stock ?? 0);
  const act = useAction();
  const priceChanged = Number(mrp) !== p.mrp || Number(sp) !== p.sellingPrice;
  const stockChanged = Number(stock) !== p.stock;

  // More details: dispatch time, shipping fees, GST/HSN, package. Only what you change is sent.
  const d0 = p.details || { shipping: {}, package: {} };
  const [d, setD] = useState({
    dispatchSla: d0.dispatchSla ?? '', local: d0.shipping?.local ?? 0, zonal: d0.shipping?.zonal ?? 0, national: d0.shipping?.national ?? 0,
    hsn: d0.hsn || '', taxCode: d0.taxCode || 'GST_18',
    pkgName: d0.package?.name || '', length: d0.package?.length ?? '', breadth: d0.package?.breadth ?? '', height: d0.package?.height ?? '', weight: d0.package?.weight ?? '', fragile: !!d0.package?.fragile,
  });
  const setDetail = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const same = (a, b) => String(a ?? '') === String(b ?? '');
  const shipChanged = !same(d.local, d0.shipping?.local) || !same(d.zonal, d0.shipping?.zonal) || !same(d.national, d0.shipping?.national);
  const taxChanged = !same(d.hsn, d0.hsn) || !same(d.taxCode, d0.taxCode);
  const pkgChanged = !same(d.length, d0.package?.length) || !same(d.breadth, d0.package?.breadth) || !same(d.height, d0.package?.height) || !same(d.weight, d0.package?.weight) || !same(d.pkgName, d0.package?.name) || d.fragile !== !!d0.package?.fragile;
  const slaChanged = !same(d.dispatchSla, d0.dispatchSla);
  const detailsChanged = shipChanged || taxChanged || pkgChanged || slaChanged;
  const saveDetails = () => {
    const body = {};
    const parts = [];
    if (slaChanged) { body.dispatchSla = d.dispatchSla; parts.push('dispatch time'); }
    if (shipChanged) { body.shipping = { local: d.local, zonal: d.zonal, national: d.national }; parts.push('shipping fees'); }
    if (taxChanged) { body.hsn = d.hsn; body.taxCode = d.taxCode; parts.push('GST / HSN'); }
    if (pkgChanged) { body.package = { name: d.pkgName, length: d.length, breadth: d.breadth, height: d.height, weight: d.weight, fragile: d.fragile }; parts.push('package'); }
    save('details', body, `Change these on the live Flipkart listing: ${parts.join(', ')}?`, `Details updated for ${p.sku}.`);
  };

  const save = (path, body, ask, msg) =>
    confirm(ask) && act.run(async () => { await api('/actions/listing/' + path, { method: 'POST', body: { sku: p.sku, ...body } }); onSaved(msg); });

  const discount = Number(mrp) > 0 && Number(sp) > 0 ? Math.round((1 - Number(sp) / Number(mrp)) * 100) : null;
  return (
    <div className="drawer-bg" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>Edit product</h3><button onClick={onClose}>Close</button></div>
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <Thumb src={p.imageUrl} size={72} />
          <p><b>{p.title}</b><br /><span className="muted small">{p.sku}</span></p>
        </div>
        <ErrorBox error={act.error} />

        <div className="card">
          <b>Price</b>
          <label>MRP (₹)</label>
          <input type="number" min="1" value={mrp} onChange={(e) => setMrp(e.target.value)} />
          <label>Your selling price (₹)</label>
          <input type="number" min="1" value={sp} onChange={(e) => setSp(e.target.value)} />
          {discount !== null && <p className="muted small">Customer sees {discount}% off.</p>}
          <button className="primary" disabled={!priceChanged || act.busy}
            onClick={() => save('price', { mrp, sellingPrice: sp }, `Change the live price on Flipkart to ₹${sp} (MRP ₹${mrp})?`, `Price updated for ${p.sku}.`)}>
            Save price
          </button>
        </div>

        <div className="card">
          <b>Stock</b>
          <label>Units in stock</label>
          <input type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)} />
          <button className="primary" disabled={!stockChanged || act.busy}
            onClick={() => save('stock', { stock }, `Set live stock on Flipkart to ${stock} units?`, `Stock updated for ${p.sku}.`)}>
            Save stock
          </button>
        </div>

        <div className="card">
          <b>More details</b>
          <p className="muted small">Shipping, tax and package details of this listing. Only what you change is sent to Flipkart.</p>
          <label>Dispatch time (the number Flipkart stores, for example 48)</label>
          <input type="number" min="1" value={d.dispatchSla} onChange={(e) => setDetail('dispatchSla', e.target.value)} />
          <div className="row">
            <div className="grow"><label>Shipping: local (₹)</label><input type="number" min="0" value={d.local} onChange={(e) => setDetail('local', e.target.value)} /></div>
            <div className="grow"><label>Zonal (₹)</label><input type="number" min="0" value={d.zonal} onChange={(e) => setDetail('zonal', e.target.value)} /></div>
            <div className="grow"><label>National (₹)</label><input type="number" min="0" value={d.national} onChange={(e) => setDetail('national', e.target.value)} /></div>
          </div>
          <div className="row">
            <div className="grow"><label>GST rate</label>
              <select value={d.taxCode} onChange={(e) => setDetail('taxCode', e.target.value)}>{['GST_0', 'GST_3', 'GST_5', 'GST_12', 'GST_18', 'GST_28'].map((g) => <option key={g} value={g}>{g.replace('GST_', '')}%</option>)}</select>
            </div>
            <div className="grow"><label>HSN code</label><input value={d.hsn} onChange={(e) => setDetail('hsn', e.target.value.replace(/\D/g, ''))} /></div>
          </div>
          <label>Package name</label>
          <input value={d.pkgName} onChange={(e) => setDetail('pkgName', e.target.value)} />
          <div className="row">
            <div className="grow"><label>Length (cm)</label><input type="number" min="0" step="any" value={d.length} onChange={(e) => setDetail('length', e.target.value)} /></div>
            <div className="grow"><label>Breadth (cm)</label><input type="number" min="0" step="any" value={d.breadth} onChange={(e) => setDetail('breadth', e.target.value)} /></div>
            <div className="grow"><label>Height (cm)</label><input type="number" min="0" step="any" value={d.height} onChange={(e) => setDetail('height', e.target.value)} /></div>
            <div className="grow"><label>Weight (kg)</label><input type="number" min="0" step="any" value={d.weight} onChange={(e) => setDetail('weight', e.target.value)} /></div>
          </div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={d.fragile} onChange={(e) => setDetail('fragile', e.target.checked)} /> Fragile</label>
          <button className="primary" disabled={!detailsChanged || act.busy} onClick={saveDetails}>Save details</button>
        </div>

        <div className="card">
          <b>Visibility</b>
          <p className="muted small">{p.status === 'ACTIVE' ? 'Customers can buy this product now.' : 'Customers cannot buy this product now.'}</p>
          {p.status === 'ACTIVE' ? (
            <button className="danger" disabled={act.busy}
              onClick={() => save('status', { status: 'INACTIVE' }, 'Stop selling this product on Flipkart?', `${p.sku} turned off.`)}>
              Turn off
            </button>
          ) : (
            <button className="primary" disabled={act.busy}
              onClick={() => save('status', { status: 'ACTIVE' }, 'Start selling this product on Flipkart?', `${p.sku} turned on.`)}>
              Turn on
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
