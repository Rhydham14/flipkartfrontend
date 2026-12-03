import { useEffect, useState } from 'react';
import { api, dt, inr } from '../api';
import { FLIPKART_SITE_URL } from '../config.js';
import { ErrorBox, Thumb, useAction } from '../components/ui.jsx';

const LEVEL = { warn: ['Note', 'late'], tip: ['Difference', 'soon'], info: ['Fact', 'info'], ok: ['In range', 'good'] };
const AREA = { price: 'Price', title: 'Title', keywords: 'Keywords', description: 'Description', sales: 'Sales', stock: 'Stock', market: 'Market' };

export default function Suggestions() {
  const [data, setData] = useState({ job: {}, items: [] });
  const a = useAction();
  const load = async () => setData(await api('/advice'));

  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!data.job?.running) return;
    const t = setInterval(() => load().catch(() => {}), 2000);
    return () => clearInterval(t);
  }, [data.job?.running]);

  const run = (force) => a.run(async () => { await api('/advice/run', { method: 'POST', body: { force } }); load(); });
  const j = data.job || {};
  const fixes = (it) => it.suggestions.filter((s) => s.level === 'warn' || s.level === 'tip').length;

  return (
    <>
      <div className="row between">
        <h2>Market comparison</h2>
        <div className="row">
          <button className="primary" disabled={j.running || a.busy} onClick={() => run(false)}>{j.running ? 'Analysing…' : 'Analyse my active listings'}</button>
          <button disabled={j.running || a.busy} onClick={() => confirm('Fetch fresh competitor data from Flipkart for every active listing? This takes about a minute.') && run(true)}>Refresh market data</button>
        </div>
      </div>
      <p className="muted">
        Each active listing is compared with similar products currently shown on Flipkart search: their real prices, ratings and titles.
        This page shows measured numbers only and does not recommend changes. Titles and descriptions are changed in Seller Hub.
      </p>
      <ErrorBox error={a.error} />

      {j.running && (
        <div className="card">
          <b>Analysing {j.done} of {j.total}…</b>
          <div className="bar" style={{ margin: '8px 0' }}><div style={{ width: `${j.total ? (j.done / j.total) * 100 : 0}%` }} /></div>
          <div className="muted small">{j.current}</div>
        </div>
      )}
      {!j.running && j.finishedAt && <div className={j.errors?.length ? 'errbox' : 'okbox'}>
        Finished {dt(j.finishedAt)}.{j.errors?.length > 0 && j.errors.map((e) => <div key={e.sku}>{e.sku}: {e.message}</div>)}
      </div>}

      {data.items.length === 0 && !j.running && <div className="empty">Nothing here yet. Click “Analyse my active listings”.</div>}

      {data.items.map((it) => <Card key={it.sku} it={it} fixes={fixes(it)} />)}
    </>
  );
}

function Card({ it, fixes }) {
  const [open, setOpen] = useState(false);
  const s = it.stats || {};
  return (
    <div className="card">
      <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <Thumb src={it.imageUrl} size={64} />
        <div className="grow">
          <b>{it.title}</b>
          <div className="muted small">
            {it.sku} · Your price {inr(it.price)} · Stock {it.stock} · Sold in 60 days: {it.soldLast60d} · Compared with {s.competitors ?? 0} similar listings
          </div>
        </div>
        <span className={'tag ' + (fixes ? 'soon' : 'good')}>{fixes ? `${fixes} difference${fixes > 1 ? 's' : ''}` : 'No differences'}</span>
      </div>

      {it.suggestions.map((g, i) => (
        <div className="sug" key={i}>
          <span className={'tag ' + LEVEL[g.level][1]}>{LEVEL[g.level][0]}</span>
          <div>
            <b>{AREA[g.area] || g.area}: </b>{g.text}
            {g.evidence && <div className="muted small">Why: {g.evidence}</div>}
          </div>
        </div>
      ))}

      {s.keywords?.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <div className="muted small">Words used by similar listings (share of listings). Green = in your title, yellow = not in your title:</div>
          {s.keywords.map((k) => <span key={k.term} className={'chip ' + (k.inTitle ? 'have' : 'miss')}>{k.term} · {k.share}%</span>)}
        </div>
      )}

      <button style={{ marginTop: 8 }} onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Show'} competitors</button>
      {open && (
        <table style={{ marginTop: 8 }}>
          <thead><tr><th>Competitor listing</th><th>Price</th><th>MRP</th><th>Off</th><th>Rating</th><th>Assured</th></tr></thead>
          <tbody>
            {it.competitors.map((c) => (
              <tr key={c.pid}>
                <td><a href={`${FLIPKART_SITE_URL}/product/p/itme?pid=${c.pid}`} target="_blank" rel="noreferrer">{c.title}</a></td>
                <td>{c.price ? inr(c.price) : '—'}</td><td>{c.mrp ? inr(c.mrp) : '—'}</td><td>{c.discount ?? '—'}%</td>
                <td>{c.rating ? `${c.rating}★ (${c.ratingCount})` : 'No ratings'}</td><td>{c.assured ? 'Yes' : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="muted small" style={{ marginTop: 6 }}>Analysed {dt(it.createdAt)}</div>
    </div>
  );
}
