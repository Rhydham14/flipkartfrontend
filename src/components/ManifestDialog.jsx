import { useEffect, useState } from 'react';
import { api, apiUrl, dt } from '../api';
import { ErrorBox, useAction } from './ui.jsx';

// The courier pickup sheet. Flipkart tells us which courier groups have packed orders waiting, then makes one PDF per group.
export default function ManifestDialog({ onClose }) {
  const [info, setInfo] = useState(null);
  const [manual, setManual] = useState('');
  const load = useAction();
  const make = useAction();

  useEffect(() => { load.run(async () => setInfo(await api('/fulfilment/handover'))); }, []);

  const generate = (group) =>
    make.run(async () => {
      const res = await fetch(apiUrl('/fulfilment/manifest'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vendorGroupCode: group.vendorGroupCode, isMps: !!group.isMps, locationId: info?.locationId, pickUpDate: group.pickUpDate }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Flipkart could not make the manifest.');
      }
      window.open(URL.createObjectURL(await res.blob()), '_blank', 'noopener');
    });

  const groups = info?.groups || [];
  return (
    <div className="drawer-bg" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>Courier manifest</h3><button onClick={onClose}>Close</button></div>
        <p className="muted small">The manifest is the pickup sheet you hand to the courier with your packed orders. Orders must be marked “ready for pickup” first.</p>
        <ErrorBox error={load.error || make.error} />
        {load.busy && <p className="muted">Asking Flipkart what is waiting for pickup…</p>}

        {info && groups.length === 0 && (
          <div className="card">
            <b>Nothing is waiting for pickup right now.</b>
            <p className="muted small">Pack an order and mark it “ready for pickup”, then come back here.</p>
          </div>
        )}
        {groups.map((g) => (
          <div className="card" key={g.vendorGroupCode + String(g.isMps)}>
            <div className="row between">
              <div>
                <b>{g.count} order{g.count === 1 ? '' : 's'} ready</b>
                <div className="muted small">Courier group {g.vendorGroupCode}{g.isMps ? ' · multi-pack' : ''}</div>
                {g.pickUpDate && <div className="muted small">Pickup {dt(g.pickUpDate.after)} to {dt(g.pickUpDate.before)}</div>}
                {g.otc?.code && <div className="small">Handover code: <b className="mono">{g.otc.code}</b></div>}
              </div>
              <button className="primary" disabled={make.busy} onClick={() => generate(g)}>{make.busy ? 'Making…' : 'Make manifest'}</button>
            </div>
          </div>
        ))}

        <details className="card">
          <summary>Enter a courier group code yourself</summary>
          <p className="muted small">Only if you already know the code from Seller Hub.</p>
          <input className="mono" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Courier group code" />
          <button disabled={make.busy || !manual.trim()} onClick={() => generate({ vendorGroupCode: manual.trim(), isMps: false })}>Make manifest</button>
        </details>
      </div>
    </div>
  );
}
