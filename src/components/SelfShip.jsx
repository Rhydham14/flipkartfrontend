import { useState } from 'react';
import { api } from '../api';
import { ErrorBox, useAction } from './ui.jsx';

const today = () => new Date().toISOString().slice(0, 10);
const addDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const KEY = 'selfShipDefaults';
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };

// For orders you deliver yourself (not with Flipkart's courier): mark dispatched, then mark delivered.
export default function SelfShip({ o, onChanged }) {
  const d = saved();
  const [f, setF] = useState({
    deliveryPartnerCode: d.deliveryPartnerCode || '', deliveryPartner: d.deliveryPartner || '', trackingId: '',
    dispatchDate: today(), tentativeDeliveryDate: addDays(4), invoiceNumber: '', invoiceDate: today(),
    address1: d.address1 || '', address2: d.address2 || '', landmark: d.landmark || '', city: d.city || '', state: d.state || '', pincode: d.pincode || '',
    deliveryDate: today(),
  });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const dispatch = useAction();
  const deliver = useAction();
  const isSelf = o.raw?.shipmentType === 'SELF';

  const sendDispatch = () =>
    confirm('Tell Flipkart you have dispatched this order yourself?') &&
    dispatch.run(async () => {
      try { localStorage.setItem(KEY, JSON.stringify({ deliveryPartnerCode: f.deliveryPartnerCode, deliveryPartner: f.deliveryPartner, address1: f.address1, address2: f.address2, landmark: f.landmark, city: f.city, state: f.state, pincode: f.pincode })); } catch {}
      await api('/fulfilment/selfship/dispatch', {
        method: 'POST',
        body: {
          shipmentId: o.shipmentId, deliveryPartnerCode: f.deliveryPartnerCode, deliveryPartner: f.deliveryPartner, trackingId: f.trackingId,
          dispatchDate: f.dispatchDate, tentativeDeliveryDate: f.tentativeDeliveryDate, invoiceNumber: f.invoiceNumber, invoiceDate: f.invoiceDate,
          address: { address1: f.address1, address2: f.address2, landmark: f.landmark, city: f.city, state: f.state, pincode: f.pincode },
        },
      });
      onChanged();
    });

  const sendDelivered = () =>
    confirm('Tell Flipkart this order was delivered to the customer?') &&
    deliver.run(async () => {
      await api('/fulfilment/selfship/delivery', { method: 'POST', body: { shipmentId: o.shipmentId, deliveryDate: f.deliveryDate } });
      onChanged();
    });

  const inp = (k, label, props = {}) => (<div className="grow"><label>{label}</label><input value={f[k]} onChange={(e) => set(k, e.target.value)} {...props} /></div>);

  return (
    <details className="card" style={{ marginTop: 16 }} open={isSelf}>
      <summary>I deliver this order myself (self-ship)</summary>
      <p className="muted small">Use this only when you deliver the order yourself instead of Flipkart's courier.</p>

      <b>1. Mark as dispatched</b>
      <div className="row">{inp('deliveryPartnerCode', 'Delivery partner code *')}{inp('deliveryPartner', 'Partner name')}</div>
      <div className="row">{inp('trackingId', 'Tracking ID')}{inp('invoiceNumber', 'Invoice number')}</div>
      <div className="row">
        {inp('dispatchDate', 'Dispatch date *', { type: 'date' })}
        {inp('tentativeDeliveryDate', 'Expected delivery *', { type: 'date' })}
        {inp('invoiceDate', 'Invoice date *', { type: 'date' })}
      </div>
      <div className="muted small">Address you are dispatching from</div>
      <div className="row">{inp('address1', 'Address line 1 *')}{inp('address2', 'Line 2')}</div>
      <div className="row">{inp('city', 'City *')}{inp('state', 'State')}{inp('pincode', 'Pincode')}{inp('landmark', 'Landmark')}</div>
      <ErrorBox error={dispatch.error} />
      <button className="primary" disabled={dispatch.busy} onClick={sendDispatch}>{dispatch.busy ? 'Sending…' : 'Mark dispatched'}</button>

      <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '16px 0' }} />
      <b>2. Mark as delivered</b>
      <div className="row">{inp('deliveryDate', 'Delivery date', { type: 'date' })}</div>
      <ErrorBox error={deliver.error} />
      <button disabled={deliver.busy} onClick={sendDelivered}>{deliver.busy ? 'Sending…' : 'Mark delivered'}</button>
    </details>
  );
}
