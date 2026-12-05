import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, apiLink, dt, inr } from '../api';
import { COURIER, GROUPS, STATES_IN, sendBy, statusText } from '../labels.js';
import { Empty, ErrorBox, Pager, Thumb, useAction } from '../components/ui.jsx';
import ManifestDialog from '../components/ManifestDialog.jsx';
import SelfShip from '../components/SelfShip.jsx';

const PACKABLE = ['APPROVED', 'PACKING_IN_PROGRESS'];
const REASONS = [
  ['not_enough_inventory', 'Not enough stock'],
  ['cannot_procure_item', 'Cannot get the item'],
  ['b2b_order', 'Bulk / business order'],
];

export default function Orders({ refreshKey }) {
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState('');
  const [data, setData] = useState({ rows: [], total: 0, images: {} });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const [manifest, setManifest] = useState(false);
  const [picked, setPicked] = useState([]);
  const [done, setDone] = useState(null);
  const load = useAction();
  const bulk = useAction();
  const group = sp.get('group') || '';
  const sla = sp.get('sla') || '';

  const qs = () => {
    const p = new URLSearchParams({ page, limit: 25 });
    if (q) p.set('q', q);
    if (sla) p.set('sla', sla);
    if (group) p.set('states', STATES_IN(group).join(','));
    return p;
  };
  const reload = () => load.run(async () => setData(await api('/orders?' + qs())));
  useEffect(() => { reload(); setPicked([]); }, [page, group, sla, q, refreshKey]);

  const set = (k, v) => {
    const n = new URLSearchParams();
    if (v) n.set(k, v);
    setSp(n);
    setPage(1);
  };
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const allIds = data.rows.filter((o) => o.state !== 'CANCELLED').map((o) => o.shipmentId);

  const bulkDispatch = () =>
    confirm(`Tell Flipkart ${picked.length} order(s) are packed and ready for courier pickup?`) &&
    bulk.run(async () => {
      await api('/actions/dispatch', { method: 'POST', body: { shipmentIds: picked } });
      setDone(`${picked.length} order(s) marked ready for pickup.`);
      setPicked([]);
      reload();
    });

  return (
    <>
      <div className="row between">
        <h2>Orders</h2>
        <div className="row" style={{ marginBottom: 0 }}>
          <button onClick={() => setManifest(true)}>Courier manifest</button>
          <a className="btn" href={apiLink('/orders?format=csv&' + qs())}>Download as Excel (CSV)</a>
        </div>
      </div>
      <div className="row tabs">
        <button className={!group && !sla ? 'primary' : ''} onClick={() => set()}>All</button>
        {GROUPS.map(([k, l]) => (
          <button key={k} className={group === k ? 'primary' : ''} onClick={() => set('group', k)}>{l}</button>
        ))}
        <button className={sla === 'overdue' ? 'danger' : ''} onClick={() => set('sla', 'overdue')}>Late to send</button>
        <button className={sla === 'due24' ? 'primary' : ''} onClick={() => set('sla', 'due24')}>Send today</button>
      </div>
      <input className="search" placeholder="Search by order number, product name, SKU or city" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
      {picked.length > 0 && (
        <div className="card row">
          <b>{picked.length} selected</b>
          <a className="btn" target="_blank" rel="noreferrer" href={apiLink('/actions/labels?ids=' + picked.join(','))}>Print labels</a>
          <button className="primary" disabled={bulk.busy} onClick={bulkDispatch}>Mark ready for pickup</button>
          <button onClick={() => setPicked([])}>Clear</button>
        </div>
      )}
      {done && <div className="okbox">{done}</div>}
      <ErrorBox error={load.error || bulk.error} />
      <div className="card">
        <table>
          <thead>
            <tr>
              <th><input type="checkbox" checked={allIds.length > 0 && picked.length === allIds.length} onChange={(e) => setPicked(e.target.checked ? allIds : [])} /></th>
              <th>Order</th><th>Product</th><th>Status</th><th>Amount</th><th>Ordered on</th><th>Send by</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((o) => {
              const s = sendBy(o.dispatchByDate, o.state);
              return (
                <tr key={o._id} className="click" onClick={() => setOpen(o)}>
                  <td onClick={(e) => e.stopPropagation()}>
                    {o.state !== 'CANCELLED' && <input type="checkbox" checked={picked.includes(o.shipmentId)} onChange={() => toggle(o.shipmentId)} />}
                  </td>
                  <td className="mono">{o.orderIds.join(', ')}</td>
                  <td>
                    {o.items.map((i, n) => (
                      <div className="row" style={{ flexWrap: 'nowrap', marginBottom: 4 }} key={n}>
                        <Thumb src={data.images?.[i.sku]} size={40} />
                        <span>{i.title || i.sku} × {i.quantity}</span>
                      </div>
                    ))}
                  </td>
                  <td><span className="pill">{statusText(o.state)}</span></td>
                  <td>{inr(o.amount)}</td>
                  <td>
                    <div>{dt(o.orderDate)}</div>
                    {o.state === 'DELIVERED' && o.deliveredAt && (
                      <div className="muted small">Delivered: {dt(o.deliveredAt)}</div>
                    )}
                  </td>
                  <td>{s ? <span className={'tag ' + s.tone}>{s.text}</span> : <span className="muted">—</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!data.rows.length && !load.busy && <Empty>No orders here.</Empty>}
        <Pager page={page} limit={25} total={data.total} onPage={setPage} />
      </div>
      {manifest && <ManifestDialog onClose={() => setManifest(false)} />}
      {open && <Detail o={open} images={data.images} onClose={() => setOpen(null)} onChanged={() => { setOpen(null); reload(); }} />}
    </>
  );
}

function Detail({ o, images = {}, onClose, onChanged }) {
  const r = o.raw || {};
  const item = (r.orderItems || [])[0] || {};
  const p = item.priceComponents || {};
  const s = sendBy(o.dispatchByDate, o.state);
  const [reason, setReason] = useState('');
  const act = useAction();
  const row = (k, v) => v !== undefined && v !== null && v !== '' && (
    <tr><td className="muted">{k}</td><td>{v}</td></tr>
  );

  const call = (path, body, ask) =>
    confirm(ask) && act.run(async () => { await api('/actions/' + path, { method: 'POST', body }); onChanged(); });

  return (
    <div className="drawer-bg" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h3>Order {o.orderIds.join(', ')}</h3>
          <button onClick={onClose}>Close</button>
        </div>
        <p><span className="pill">{statusText(o.state)}</span> {s && <span className={'tag ' + s.tone}>{s.text}</span>}</p>
        {(r.orderItems || []).map((i) => (
          <div className="card row" style={{ flexWrap: 'nowrap' }} key={i.orderItemId}>
            <Thumb src={images[i.sku]} size={72} />
            <div>
              <b>{i.title}</b>
              <div className="muted small">SKU: {i.sku} · Quantity: {i.quantity}</div>
            </div>
          </div>
        ))}
        <table>
          <tbody>
            {row('Ordered on', dt(o.orderDate))}
            {row('Delivered on', o.state === 'DELIVERED' && o.deliveredAt ? dt(o.deliveredAt) : undefined)}
            {row('Send by', dt(o.dispatchByDate))}
            {row('Payment', item.paymentType === 'COD' ? 'Cash on delivery' : item.paymentType === 'PREPAID' ? 'Paid online' : item.paymentType)}
            {row('Selling price', p.sellingPrice !== undefined && inr(p.sellingPrice))}
            {row('Flipkart discount', p.flipkartDiscount ? inr(p.flipkartDiscount) : undefined)}
            {row('Shipping charge', p.shippingCharge ? inr(p.shippingCharge) : undefined)}
            {row('Order total', inr(o.amount))}
            {row('Courier', COURIER[r.logistics_partner] || r.logistics_partner)}
            {row('Deliver to', [o.city, o.pincode].filter(Boolean).join(' – '))}
            {row('Cancelled because', item.cancellationReason && item.cancellationReason.replace(/_/g, ' '))}
          </tbody>
        </table>

        <ErrorBox error={act.error} />
        {o.state !== 'CANCELLED' && (
          <div className="row" style={{ marginTop: 14 }}>
            {PACKABLE.includes(o.state) && (
              <button className="primary" disabled={act.busy}
                onClick={() => call('pack', { shipmentId: o.shipmentId }, 'Create the invoice and shipping label, and mark this order as packed?')}>
                {act.busy ? 'Working…' : 'Pack & create label'}
              </button>
            )}
            {o.state === 'PACKED' && (
              <button className="primary" disabled={act.busy}
                onClick={() => call('dispatch', { shipmentIds: [o.shipmentId] }, 'Tell Flipkart this order is ready for courier pickup?')}>
                Ready for pickup
              </button>
            )}
            <a className="btn" target="_blank" rel="noreferrer" href={apiLink(`/orders/${o.shipmentId}/labels`)}>Print label</a>
            <a className="btn" target="_blank" rel="noreferrer" href={apiLink(`/orders/${o.shipmentId}/invoices`)}>Invoice</a>
            <a className="btn" target="_blank" rel="noreferrer" title="Label without the invoice. Does not change the order's status." href={apiLink(`/fulfilment/label-only?ids=${o.shipmentId}&reprint=true`)}>Label only</a>
          </div>
        )}
        {o.state !== 'CANCELLED' && <SelfShip o={o} onChanged={onChanged} />}
        {PACKABLE.includes(o.state) && (
          <div className="card" style={{ marginTop: 16 }}>
            <b>Cancel this order</b>
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="">Why are you cancelling?</option>
              {REASONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <button className="danger" disabled={!reason || act.busy}
              onClick={() => call('cancel', { shipmentId: o.shipmentId, reason }, 'Cancel this order? The customer will be told and this cannot be undone.')}>
              Cancel order
            </button>
            <p className="muted small">Late cancellations can affect your seller rating.</p>
          </div>
        )}
      </div>
    </div>
  );
}
