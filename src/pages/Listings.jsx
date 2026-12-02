import { useState } from 'react';
import { fkCall } from '../api';
import { ErrorBox, Json, useAction } from '../components/ui.jsx';

// Request bodies for price/inventory differ by account setup; edit the JSON to match the
// Listing Management reference at https://seller.flipkart.com/api-docs/FMSAPI.html
export default function Listings() {
  const [skus, setSkus] = useState('');
  const [tab, setTab] = useState('lookup');
  const [body, setBody] = useState('{}');
  const [res, setRes] = useState(null);
  const a = useAction();

  const lookup = () =>
    a.run(async () => {
      setRes(null);
      const ids = skus.split(/[\s,]+/).filter(Boolean).map(encodeURIComponent).join(',');
      setRes(await fkCall('GET', `/sellers/listings/v3/${ids}`));
    });

  const update = (path) =>
    a.run(async () => {
      let parsed;
      try { parsed = JSON.parse(body); } catch { throw new Error('Body is not valid JSON'); }
      if (!confirm('This updates your live Flipkart listing. Continue?')) return;
      setRes(await fkCall('POST', path, parsed));
    });

  return (
    <>
      <h2>Listings</h2>
      <div className="row tabs">
        {[['lookup', 'Look up SKUs'], ['price', 'Update price'], ['inventory', 'Update inventory']].map(([k, l]) => (
          <button key={k} className={tab === k ? 'primary' : ''} onClick={() => { setTab(k); setRes(null); }}>{l}</button>
        ))}
      </div>
      <div className="card">
        {tab === 'lookup' && (
          <>
            <label>SKU IDs (comma or space separated)</label>
            <input value={skus} onChange={(e) => setSkus(e.target.value)} />
            <button className="primary" disabled={a.busy || !skus.trim()} onClick={lookup}>Fetch from Flipkart</button>
          </>
        )}
        {tab !== 'lookup' && (
          <>
            <label>Request body for /sellers/listings/v3/update/{tab}</label>
            <textarea className="mono" rows={10} value={body} onChange={(e) => setBody(e.target.value)} />
            <button className="primary" disabled={a.busy} onClick={() => update(`/sellers/listings/v3/update/${tab}`)}>Send update</button>
          </>
        )}
      </div>
      <ErrorBox error={a.error} />
      {res && (
        <div className="card">
          <p><b className={res.status >= 400 ? 'err' : 'ok'}>HTTP {res.status}</b></p>
          <Json data={res.data} />
        </div>
      )}
    </>
  );
}
