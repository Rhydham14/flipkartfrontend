import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../../api';
import { ErrorBox, Stat, useAction } from '../../components/ui.jsx';
import { RangeSelect, announce, dShort, money, rangeQuery, useLoad } from './shared.jsx';

function StartCard({ onDone }) {
  const [balance, setBalance] = useState('');
  const { busy, error, run } = useAction();
  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      await api('/accounts/start', { method: 'POST', body: { openingBalance: Number(balance || 0) } });
      announce();
      onDone();
    });
  };
  return (
    <form className="card" onSubmit={submit} style={{ maxWidth: 640 }}>
      <h3>Start accounts</h3>
      <p className="muted">
        Manage your standalone books: inventory, manual sales and returns, expenses, bank ledger, and profit & loss.
      </p>
      <label>Current bank balance (₹)</label>
      <input type="number" step="0.01" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0" required />
      <div className="muted small">You can add products, stock levels, and cost prices in Inventory anytime.</div>
      <ErrorBox error={error} />
      <div className="row" style={{ marginTop: 14 }}>
        <button className="primary" disabled={busy}>{busy ? 'Starting…' : 'Start accounts'}</button>
      </div>
    </form>
  );
}

export default function Overview() {
  const [days, setDays] = useState('30');
  const { data, error, reload } = useLoad(`/accounts/overview?${rangeQuery(days)}`);

  if (error) return <ErrorBox error={error} />;
  if (!data) return <div className="muted">Loading…</div>;
  if (!data.started) return (<><h2>Accounts</h2><p className="muted">Standalone inventory, sales, bank and profit tracking.</p><StartCard onDone={reload} /></>);

  const s = data.summary;
  const recent = data.recentSales || [];
  return (
    <>
      <div className="row between">
        <div>
          <h2>Accounts overview</h2>
          <div className="muted">Started {dShort(data.settings.startedAt)}.</div>
        </div>
        <RangeSelect value={days} onChange={setDays} />
      </div>

      <div className="grid stats">
        <Stat label="Bank balance" value={money(data.balance)} icon="bank" sub="Right now" />
        <Stat label="Sales" value={money(s.revenue)} icon="cart" sub={`${s.orders} sales recorded`} />
        <Stat label={s.netProfit < 0 ? 'Loss' : 'Net profit'} value={money(s.netProfit)} icon="rupee" tone={s.netProfit < 0 ? 'bad' : ''} sub="After cost, fees, expenses, returns, damage" />
        <Stat label="Expenses" value={money(s.expenses)} icon="receipt" />
        <Stat label="Stock value" value={money(data.stockValue)} icon="products" sub={data.lowStock ? `${data.lowStock} running low` : 'At cost price'} tone={data.lowStock ? 'warn' : ''} />
        <Stat label="Invested" value={money(data.investment.invested - data.investment.withdrawn)} icon="rupee" sub="Put in minus taken out" />
      </div>

      <div className="card">
        <h3>Sales, cost and profit by month</h3>
        {data.series.length === 0 ? (
          <div className="muted small">Nothing to show yet. Record a sale or expense to see your monthly summary.</div>
        ) : (
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={data.series}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => money(v)} />
                <Legend />
                <Bar isAnimationActive={false} dataKey="revenue" name="Sales" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Bar isAnimationActive={false} dataKey="expenses" name="Expenses" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                <Bar isAnimationActive={false} dataKey="netProfit" name="Net profit" fill="#22c55e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="card">
        <div className="row between"><h3 style={{ margin: 0 }}>Recent sales</h3><Link to="/accounts/sales" className="btn mini">See all</Link></div>
        {recent.length === 0 ? (
          <div className="muted small">No sales recorded yet.</div>
        ) : (
          <table>
            <thead><tr><th>Date</th><th>Ref</th><th>OG Products</th><th>Amount</th><th>Status</th></tr></thead>
            <tbody>
              {recent.map((r) => (
                <tr key={r._id}>
                  <td>{dShort(r.shippedAt)}</td>
                  <td className="mono">{r.orderId}</td>
                  <td>{r.itemsSummary || `${r.itemsCount} unit(s)`}</td>
                  <td>{money(r.amount)}</td>
                  <td>{r.voided ? <span className="tag late">Returned</span> : <span className="tag good">Completed</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
