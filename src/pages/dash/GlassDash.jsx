import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Link } from 'react-router-dom';
import { api, dt, inr } from '../../api';
import { statusText } from '../../labels.js';
import Icon from '../../components/icons.jsx';
import { Thumb } from '../../components/ui.jsx';
import { axis, bucket, per, short, sum } from './shared.jsx';

const pctBadge = (p) => (p === null ? null : <span className={'gd-badge ' + (p >= 0 ? 'up' : 'down')}>{p >= 0 ? '+' : ''}{p}%</span>);

// Semicircle gauge made of ticks; filled ticks show the rate.
function Gauge({ value }) {
  const N = 32;
  const cx = 130, cy = 120, r1 = 78, r2 = 104;
  const filled = Math.round((value ?? 0) * N);
  return (
    <svg viewBox="0 0 260 132" className="gd-gauge" aria-hidden="true">
      <defs>
        <linearGradient id="gdTick" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#6d5bf5" /><stop offset="1" stopColor="#a855f7" /></linearGradient>
      </defs>
      {Array.from({ length: N }, (_, i) => {
        const a = Math.PI - (i / (N - 1)) * Math.PI;
        const x1 = cx + r1 * Math.cos(a), y1 = cy - r1 * Math.sin(a);
        const x2 = cx + r2 * Math.cos(a), y2 = cy - r2 * Math.sin(a);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth="6" strokeLinecap="round" stroke={i < filled ? 'url(#gdTick)' : 'var(--line)'} />;
      })}
    </svg>
  );
}

function BarTip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return <div className="gd-tip"><b>{inr(p.revenue)}</b><span>{p.label} · {p.placed} orders</span></div>;
}

// "Glass" layout: big number cards, average-sales bars, fulfilment progress, success-rate gauge, recent orders.
export default function GlassDash({ d, days }) {
  const [recent, setRecent] = useState({ rows: [], images: {} });
  useEffect(() => { api('/orders?limit=6&page=1').then(setRecent).catch(() => {}); }, [d.lastSyncedAt]);

  const size = days <= 14 ? 1 : days <= 120 ? 7 : 30;
  const v = useMemo(() => {
    const cur = bucket(d.daily, size);
    const prevRev = sum(d.prevDaily, 'revenue');
    const curRev = sum(d.daily, 'revenue');
    const pct = prevRev > 0 ? Math.round(((curRev - prevRev) / prevRev) * 100) : null;
    const max = Math.max(0, ...cur.map((c) => c.revenue));
    const hi = max > 0 ? cur.findIndex((c) => c.revenue === max) : -1;
    const count = (s) => d.byState.find((x) => x._id === s)?.count || 0;
    const shipped = count('SHIPPED') + count('DELIVERED');
    const cancelled = count('CANCELLED');
    const active = d.shipments; // not cancelled
    const toSend = Math.max(0, active - shipped);
    const total = active + cancelled;
    return { cur, prevRev, curRev, pct, hi, shipped, cancelled, active, toSend, rate: total ? active / total : null, total };
  }, [d, size]);

  const pending = (d.overdue || 0) + (d.dueSoon || 0);

  return (
    <div className="gd">
      <div className="gd-stats">
        <div className="card gd-stat"><div className="gd-val">{inr(d.revenue)}</div><div className="muted">Sales, last {days} days</div></div>
        <div className="card gd-stat"><div className="gd-val">{d.shipments}</div><div className="muted">Orders (not cancelled)</div></div>
        <div className="card gd-stat"><div className="gd-val">{pending}</div><div className="muted">Orders waiting to ship</div></div>
        <div className="card gd-stat"><div className="gd-val">{inr(d.avgOrderValue)}</div><div className="muted">Average order value</div></div>
      </div>

      <div className="gd-main">
        <div className="card gd-sales">
          <div className="dcard-head">
            <div><h3>Average sales</h3><div className="muted small">{'Sales ' + per(size).toLowerCase()}</div></div>
            <Link className="gd-arrow" to="/orders" aria-label="Open orders"><Icon name="orders" size={18} /></Link>
          </div>
          <div className="gd-figures">
            <div><div className="muted small">This period</div><div className="gd-big">{inr(v.curRev)} {pctBadge(v.pct)}</div></div>
            <div><div className="muted small">Before</div><div className="gd-big gd-dim">{inr(v.prevRev)}</div></div>
          </div>
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={v.cur} margin={{ top: 28, right: 4, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="gdHi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8b5cf6" /><stop offset="1" stopColor="#6d5bf5" /></linearGradient>
                <linearGradient id="gdLo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8b9cff" stopOpacity=".38" /><stop offset="1" stopColor="#8b9cff" stopOpacity=".12" /></linearGradient>
              </defs>
              <XAxis dataKey="label" {...axis} />
              <YAxis {...axis} width={38} tickFormatter={short} />
              <Tooltip content={<BarTip />} cursor={{ fill: 'transparent' }} />
              <Bar dataKey="revenue" radius={[10, 10, 6, 6]} maxBarSize={44} minPointSize={6}>
                {v.cur.map((c, i) => <Cell key={c.label + i} fill={i === v.hi ? 'url(#gdHi)' : 'url(#gdLo)'} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="gd-side">
          <div className="card">
            <div className="dcard-head"><h3>Fulfilment status</h3><Link className="gd-arrow" to="/orders?group=todo" aria-label="Open orders to send"><Icon name="orders" size={18} /></Link></div>
            <div className="muted small">{v.toSend ? 'In progress' : 'All caught up'}</div>
            <div className="gd-progress"><i style={{ width: `${v.active ? Math.max(4, Math.round((v.shipped / v.active) * 100)) : 0}%` }} /></div>
            <div className="gd-rows">
              <div><span>Shipped or delivered</span><b>{v.shipped}</b></div>
              <div><span>Still to send</span><b>{v.toSend}</b></div>
            </div>
            <Link className="btn gd-wide" to="/orders?group=todo">View orders</Link>
          </div>

          <div className="card">
            <div className="dcard-head"><h3>Orders not cancelled</h3></div>
            <div className="gd-gauge-wrap">
              <Gauge value={v.rate} />
              <div className="gd-rate">{v.rate === null ? '—' : (v.rate * 100).toFixed(1) + '%'}</div>
            </div>
            <div className="muted small" style={{ textAlign: 'center' }}>Share of orders that were not cancelled, last {days} days</div>
            <div className="gd-two">
              <div><div className="muted small">Not cancelled</div><b>{v.active}</b></div>
              <div><div className="muted small">Cancelled</div><b>{v.cancelled}</b></div>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="dcard-head"><h3>Recent orders</h3><Link to="/orders">See all</Link></div>
        <table>
          <thead><tr><th>Product</th><th>Order</th><th>Status</th><th>Amount</th><th>Date</th></tr></thead>
          <tbody>
            {recent.rows.map((o) => (
              <tr key={o._id}>
                <td>
                  <div className="row" style={{ flexWrap: 'nowrap', marginBottom: 0 }}>
                    <Thumb src={recent.images?.[o.items?.[0]?.sku]} size={34} />
                    <span>{o.items?.[0]?.title || o.items?.[0]?.sku}{o.items?.length > 1 ? ` +${o.items.length - 1} more` : ''}</span>
                  </div>
                </td>
                <td className="mono">{o.orderIds?.[0]}</td>
                <td><span className="pill">{statusText(o.state)}</span></td>
                <td>{inr(o.amount)}</td>
                <td>{dt(o.orderDate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!recent.rows.length && <div className="muted" style={{ padding: 16, textAlign: 'center' }}>No orders yet.</div>}
      </div>
    </div>
  );
}
