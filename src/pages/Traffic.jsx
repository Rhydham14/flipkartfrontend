import { useEffect, useRef, useState } from 'react';
import { api, apiFetch, dt } from '../api';
import { SELLER_HUB_URL } from '../config.js';
import { ErrorBox, useAction } from '../components/ui.jsx';

const n = (v) => (v === null || v === undefined ? '—' : Number(v).toLocaleString('en-IN'));
const dFull = (v) => {
  if (!v) return '—';
  const s = String(v).trim();
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00Z`) : new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
};

// Seller Hub deep link to the traffic report download page. Flipkart shows its login page
// when there is no session and brings the seller back to this page after login; when already
// logged in it opens the report page directly. (A browser can't read another site's login state,
// so one link handles both cases.)
const SELLER_HUB_TRAFFIC_URL = SELLER_HUB_URL + '/index.html#dashboard/growth/seller-insights?section=purchase_funnel&selectedPeriod=last_30_days';

export default function Traffic() {
  const [sum, setSum] = useState(null);
  const [done, setDone] = useState(null);
  const [dedupeMsg, setDedupeMsg] = useState(null);
  const file = useRef();
  const up = useAction();
  const dedupeAct = useAction();

  const refresh = async () => setSum(await api('/traffic/summary'));
  useEffect(() => { refresh(); }, []);

  // Desktop app: files downloaded from the Seller Hub panel are imported by the app and reported here.
  useEffect(() => window.desktop?.onImported((d) => {
    if (d.error) up.setError(Object.assign(new Error(d.error), { details: d.details })); else { setDone(d); refresh(); }
  }), []);

  const upload = (f) =>
    f && up.run(async () => {
      setDone(null);
      setDedupeMsg(null);
      const res = await apiFetch('/traffic/upload?name=' + encodeURIComponent(f.name), { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: f });
      const d = await res.json();
      if (!res.ok) throw Object.assign(new Error(d.error), { details: d.details });
      setDone(d);
      refresh();
    });

  const cleanDuplicates = () =>
    dedupeAct.run(async () => {
      setDedupeMsg(null);
      const r = await api('/traffic/dedupe', { method: 'POST' });
      setDedupeMsg(r.removed > 0 ? `Removed ${r.removed} duplicate row(s).` : 'No duplicate rows found.');
      refresh();
    });

  return (
    <>
      <h2>Traffic</h2>
      <p className="muted">
        Flipkart does not share impressions, clicks or add-to-cart through its API. Download the traffic report from Seller Hub (CSV or Excel) and upload it here.
        Uploading a newer report replaces the numbers for the same dates.
      </p>

      <div className="card">
        <h3>Download from Seller Hub</h3>
        <p className="muted small">Log in to Flipkart Seller Hub (if you are already logged in, you go straight to the traffic report), download the report, then upload it below.</p>
        <a
          className="btn primary"
          href={SELLER_HUB_TRAFFIC_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            // Desktop app: show Seller Hub in a built-in panel (Flipkart blocks iframes, so a browser can't embed it).
            if (window.desktop) { e.preventDefault(); window.desktop.openSellerHub(SELLER_HUB_TRAFFIC_URL); }
          }}
        >Open Seller Hub traffic report ↗</a>
        {window.desktop && <p className="muted small">Opens beside this page. Click Download in Seller Hub and the file is imported automatically.</p>}
      </div>

      <div className="card">
        <h3>Upload traffic report</h3>
        <input ref={file} type="file" accept=".csv,.xlsx" disabled={up.busy} onChange={(e) => { upload(e.target.files[0]); e.target.value = ''; }} />
        {up.busy && <p className="muted">Reading the file…</p>}
        <ErrorBox error={up.error} />
        {done && (
          <div className="okbox">
            Imported <b>{done.fileName}</b> – {done.rows} unique row{done.rows === 1 ? '' : 's'}{done.perProduct ? ', matched per product' : ' (account totals only)'}.
            {(done.fromDate || done.toDate) && <span> ({dFull(done.fromDate)} to {dFull(done.toDate)})</span>}
            {done.duplicatesRemoved > 0 && <span> Removed {done.duplicatesRemoved} duplicate row{done.duplicatesRemoved === 1 ? '' : 's'}.</span>}
            {done.replacedRows > 0 && <span> Updated {done.replacedRows} existing row{done.replacedRows === 1 ? '' : 's'}.</span>}
            {done.duplicateFile && <span> (Duplicate file upload merged without adding extra entries.)</span>}
            {done.unrecognisedColumns?.length > 0 && <div className="small">Columns not used: {done.unrecognisedColumns.join(', ')}</div>}
          </div>
        )}
      </div>

      <div className="card">
        <h3>What's imported</h3>
        {sum?.has ? (
          <>
            <p>
              Impressions <b>{n(sum.impressions)}</b> · Clicks <b>{n(sum.clicks)}</b> · Add to cart <b>{n(sum.addToCart)}</b> · Orders <b>{n(sum.orders)}</b>
              {sum.from && <span className="muted"> ({dFull(sum.from)} to {dFull(sum.to)})</span>}
            </p>
            <table>
              <thead><tr><th>File</th><th>From</th><th>To</th><th>Rows</th><th>Imported</th></tr></thead>
              <tbody>
                {sum.imports.map((i) => (
                  <tr key={i._id}>
                    <td>{i.fileName}</td>
                    <td>{dFull(i.fromDate)}</td>
                    <td>{dFull(i.toDate)}</td>
                    <td>{i.rows}</td>
                    <td>{dt(i.importedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {dedupeMsg && <div className="okbox" style={{ marginBottom: 10 }}>{dedupeMsg}</div>}
            <ErrorBox error={dedupeAct.error} />
            <div className="row" style={{ gap: 8 }}>
              <button type="button" disabled={dedupeAct.busy} onClick={cleanDuplicates}>
                {dedupeAct.busy ? 'Checking…' : 'Remove duplicates'}
              </button>
              <button className="danger" onClick={() => confirm('Delete all imported traffic numbers?') && api('/traffic/data', { method: 'DELETE' }).then(refresh)}>Delete imported traffic data</button>
            </div>
          </>
        ) : (
          <p className="muted">Nothing imported yet.</p>
        )}
      </div>
    </>
  );
}
