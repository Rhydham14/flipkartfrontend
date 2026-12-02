import { useState } from 'react';
import { api, dt } from '../api';
import { ErrorBox, Json, useAction } from './ui.jsx';

const ACTIONS = {
  approve: { label: 'Approve the return', path: 'approve', ask: 'Approve this return on Flipkart?' },
  reject: { label: 'Reject the return', path: 'reject', ask: 'Reject this return on Flipkart? This cannot be undone.' },
  complete: { label: 'Mark return received', path: 'complete', ask: 'Tell Flipkart this return has reached your warehouse?' },
  pickup: { label: 'Schedule pickup', path: 'pickup', ask: 'Tell Flipkart the pickup date for this return?' },
  attempt: { label: 'Pickup was attempted but failed', path: 'pickup-attempt', ask: 'Tell Flipkart the pickup was attempted and not completed?' },
};
const today = () => new Date().toISOString().slice(0, 10);
const first = (raw, ...keys) => { for (const k of keys) if (raw?.[k]) return raw[k]; return ''; };

// Handle one return: approve, reject, mark received, schedule pickup, or report a failed pickup attempt.
export default function ReturnActions({ r, onClose, onDone }) {
  const raw = r.raw || {};
  const [action, setAction] = useState('approve');
  const [f, setF] = useState({
    comments: '', serviceDate: today(), pickupDate: today(), newPickupDate: '', reason: '',
    locationId: first(raw, 'locationId', 'location_id', 'sellerLocationId'),
    serviceFulfilmentId: first(raw, 'serviceFulfilmentId', 'service_fulfilment_id', 'serviceFulfillmentId'),
  });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const a = useAction();
  const A = ACTIONS[action];
  const needsService = action === 'approve' || action === 'reject';

  const submit = () =>
    confirm(`${A.ask}\n\n${r.title || r.sku || r.returnId}`) &&
    a.run(async () => {
      const body = { returnId: r.returnId, locationId: f.locationId, serviceFulfilmentId: f.serviceFulfilmentId };
      if (action === 'approve') Object.assign(body, { comments: f.comments, serviceDate: f.serviceDate });
      if (action === 'reject') Object.assign(body, { comments: f.comments, serviceDate: f.serviceDate });
      if (action === 'pickup') Object.assign(body, { pickupDate: f.pickupDate });
      if (action === 'attempt') Object.assign(body, { pickupDate: f.pickupDate, newPickupDate: f.newPickupDate, reason: f.reason });
      await api('/fulfilment/returns/' + A.path, { method: 'POST', body });
      onDone(`${A.label}: done.`);
    });

  return (
    <div className="drawer-bg" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>Return</h3><button onClick={onClose}>Close</button></div>
        <div className="card">
          <b>{r.title || r.sku || r.returnId}</b>
          <div className="muted small">Return {r.returnId} · Order item {r.orderItemId || '—'}</div>
          <p><span className="pill">{(r.status || '').replace(/_/g, ' ').toLowerCase()}</span> {r.source && <span className="muted small">{r.source.replace(/_/g, ' ')}</span>}</p>
          <div className="muted small">{r.reason ? `Reason: ${r.reason}. ` : ''}Created {dt(r.createdAt_f)}</div>
        </div>

        <div className="card">
          <b>What do you want to do?</b>
          <select value={action} onChange={(e) => setAction(e.target.value)} style={{ marginTop: 8 }}>
            {Object.entries(ACTIONS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>

          {(action === 'approve' || action === 'reject') && (
            <>
              <label>{action === 'reject' ? 'Reason for rejecting' : 'Comment'}</label>
              <input value={f.comments} onChange={(e) => set('comments', e.target.value)} placeholder="A short note for Flipkart" />
              <label>Service date{action === 'approve' ? ' (optional)' : ''}</label>
              <input type="date" value={f.serviceDate} onChange={(e) => set('serviceDate', e.target.value)} />
            </>
          )}
          {(action === 'pickup' || action === 'attempt') && (
            <>
              <label>{action === 'attempt' ? 'Date the pickup was attempted' : 'Pickup date'}</label>
              <input type="date" value={f.pickupDate} onChange={(e) => set('pickupDate', e.target.value)} />
            </>
          )}
          {action === 'attempt' && (
            <>
              <label>Why was it not picked up?</label>
              <input value={f.reason} onChange={(e) => set('reason', e.target.value)} placeholder="e.g. Customer not available" />
              <label>New pickup date</label>
              <input type="date" value={f.newPickupDate} onChange={(e) => set('newPickupDate', e.target.value)} />
            </>
          )}

          <details style={{ marginTop: 8 }} open={!f.locationId || (needsService && !f.serviceFulfilmentId)}>
            <summary>Flipkart IDs {(!f.locationId || (needsService && !f.serviceFulfilmentId)) && <span className="err">· missing, please enter</span>}</summary>
            <p className="muted small">Taken from Flipkart's return record. If Flipkart did not send them, copy them from Seller Hub.</p>
            <label>Location ID</label>
            <input className="mono" value={f.locationId} onChange={(e) => set('locationId', e.target.value)} />
            {needsService && (
              <>
                <label>Service fulfilment ID</label>
                <input className="mono" value={f.serviceFulfilmentId} onChange={(e) => set('serviceFulfilmentId', e.target.value)} />
              </>
            )}
          </details>

          <ErrorBox error={a.error} />
          <button className={action === 'reject' ? 'danger' : 'primary'} style={{ width: '100%', marginTop: 10 }} disabled={a.busy} onClick={submit}>
            {a.busy ? 'Sending to Flipkart…' : A.label}
          </button>
        </div>

        <details className="card">
          <summary>Technical details from Flipkart</summary>
          <Json data={raw} />
        </details>
      </div>
    </div>
  );
}
