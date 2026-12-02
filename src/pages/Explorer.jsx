import { useState } from 'react';
import { fkCall } from '../api';
import { ENDPOINTS } from '../components/endpoints.js';
import { ErrorBox, Json, useAction } from '../components/ui.jsx';

export default function Explorer() {
  const [method, setMethod] = useState('POST');
  const [path, setPath] = useState('/sellers/v3/shipments/filter');
  const [query, setQuery] = useState('');
  const [body, setBody] = useState('{\n  "filter": {}\n}');
  const [res, setRes] = useState(null);
  const a = useAction();

  const pick = (i) => {
    if (i === '') return;
    const [, m, p, b] = ENDPOINTS[i];
    setMethod(m); setPath(p); setBody(b);
  };

  const send = () =>
    a.run(async () => {
      setRes(null);
      let parsed;
      if (method !== 'GET' && body.trim()) {
        try { parsed = JSON.parse(body); } catch { throw new Error('Request body is not valid JSON'); }
      }
      const params = Object.fromEntries(new URLSearchParams(query));
      setRes(await fkCall(method, path, parsed, params));
    });

  const groups = [...new Set(ENDPOINTS.map((e) => e[0]))];
  return (
    <>
      <h2>API Explorer</h2>
      <p className="muted">
        Call any Seller API v3 endpoint with your stored token. Replace placeholders like {'{shipmentIds}'} in the path
        before sending. Write actions (dispatch, cancel, price/inventory updates, return decisions) act on your real account.
      </p>
      <div className="card">
        <select onChange={(e) => pick(e.target.value)} defaultValue="">
          <option value="">Choose an endpoint…</option>
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {ENDPOINTS.map((e, i) => e[0] === g && <option key={i} value={i}>{e[1]} {e[2]}</option>)}
            </optgroup>
          ))}
        </select>
        <div className="row">
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            {['GET', 'POST', 'PUT', 'DELETE'].map((m) => <option key={m}>{m}</option>)}
          </select>
          <input className="grow mono" value={path} onChange={(e) => setPath(e.target.value)} />
        </div>
        <input className="mono" placeholder="Query string, e.g. source=customer_return&createdAfter=2026-01-01" value={query} onChange={(e) => setQuery(e.target.value)} />
        {method !== 'GET' && <textarea className="mono" rows={10} value={body} onChange={(e) => setBody(e.target.value)} />}
        <button className="primary" disabled={a.busy} onClick={send}>{a.busy ? 'Sending…' : 'Send'}</button>
      </div>
      <ErrorBox error={a.error} />
      {res && (
        <div className="card">
          <p><b className={res.status >= 400 ? 'err' : 'ok'}>HTTP {res.status}</b> · {res.ms} ms</p>
          <Json data={res.data} />
        </div>
      )}
    </>
  );
}
