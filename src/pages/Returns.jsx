import { useEffect, useState } from 'react';
import { api, dt } from '../api';
import { Empty, ErrorBox, Pager, useAction } from '../components/ui.jsx';
import ReturnActions from '../components/ReturnActions.jsx';

export default function Returns({ refreshKey }) {
  const [data, setData] = useState({ rows: [], total: 0 });
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const [done, setDone] = useState(null);
  const load = useAction();
  const reload = () => load.run(async () => setData(await api('/returns?' + new URLSearchParams({ page, limit: 25, ...(q && { q }) }))));
  useEffect(() => { reload(); }, [page, q, refreshKey]);

  return (
    <>
      <h2>Returns</h2>
      <input className="search" placeholder="Search by order, product or reason" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
      {done && <div className="okbox">{done}</div>}
      <ErrorBox error={load.error} />
      <div className="card">
        <table>
          <thead><tr><th>Order item</th><th>Product</th><th>Status</th><th>Reason</th><th>Date</th></tr></thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r._id} className="click" onClick={() => setOpen(r)}>
                <td className="mono">{r.orderItemId}</td><td>{r.title || r.sku}</td>
                <td><span className="pill">{(r.status || '').replace(/_/g, ' ').toLowerCase()}</span></td>
                <td>{r.reason}</td><td>{dt(r.createdAt_f)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.rows.length && !load.busy && <Empty>No returns from your customers yet. 🎉</Empty>}
        <Pager page={page} limit={25} total={data.total} onPage={setPage} />
      </div>
      {open && <ReturnActions r={open} onClose={() => setOpen(null)} onDone={(msg) => { setOpen(null); setDone(msg); reload(); }} />}
    </>
  );
}
