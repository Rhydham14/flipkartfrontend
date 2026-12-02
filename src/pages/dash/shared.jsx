import { CartesianGrid } from 'recharts';
import Icon from '../../components/icons.jsx';

export const C = { blue: '#4f8cff', green: '#22c8a0', violet: '#8b5cf6', amber: '#f59e0b', red: '#ef4444', pink: '#f43f5e' };
export const tip = { contentStyle: { background: 'var(--glass-strong)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--text)', fontSize: 12 } };
export const axis = { fontSize: 11, tick: { fill: 'var(--muted)' }, tickLine: false, axisLine: false };
export const grid = <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />;
export const short = (n) => (n >= 1e5 ? (n / 1e5).toFixed(1) + 'L' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(Math.round(n)));
export const per = (size) => (size === 1 ? 'Per day' : size === 7 ? 'Per week' : 'Per month');
export const sum = (rows, k) => rows.reduce((a, r) => a + (r[k] || 0), 0);

// Group day-by-day rows into days (short periods) or weeks (long periods).
export function bucket(rows, size) {
  if (size === 1) return rows.map((r) => ({ ...r, label: r.date.slice(5) }));
  const out = [];
  for (let i = 0; i < rows.length; i += size) {
    const part = rows.slice(i, i + size);
    out.push({ label: part[0].date.slice(5), revenue: sum(part, 'revenue'), units: sum(part, 'units'), placed: sum(part, 'placed'), cancelled: sum(part, 'cancelled'), shipped: sum(part, 'shipped') });
  }
  return out;
}

export function Card({ title, sub, right, children, className = '' }) {
  return (
    <div className={'card dcard ' + className}>
      <div className="dcard-head">
        <div><h3>{title}</h3>{sub && <div className="muted small">{sub}</div>}</div>
        {right}
      </div>
      {children}
    </div>
  );
}

export function Tile({ tone, icon, value, label, delta }) {
  return (
    <div className={'tile ' + tone}>
      <span className="tile-ico"><Icon name={icon} size={18} /></span>
      <div className="tile-val">{value}</div>
      <div className="tile-label">{label}</div>
      <div className="tile-delta">{delta}</div>
    </div>
  );
}

export function deltaText(now, before) {
  if (before > 0) {
    const p = Math.round(((now - before) / before) * 100);
    return <span className={p >= 0 ? 'up' : 'down'}>{p >= 0 ? '+' : ''}{p}% from yesterday</span>;
  }
  return <span className="muted">{now > 0 ? 'Nothing yesterday' : 'No change'}</span>;
}

export function exportCsv(daily) {
  const head = 'date,orders,cancelled,shipped_or_delivered,sales_inr,units_sold';
  const rows = daily.map((d) => [d.date, d.placed, d.cancelled, d.shipped, Math.round(d.revenue), d.units].join(','));
  const url = URL.createObjectURL(new Blob([[head, ...rows].join('\n')], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: url, download: 'daily-sales.csv' }).click();
  URL.revokeObjectURL(url);
}
