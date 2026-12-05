import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../../api';
import { ErrorBox, Stat, useAction } from '../../components/ui.jsx';
import { RangeSelect, announce, dShort, money, rangeQuery, useLoad } from './shared.jsx';

function StartCard({ onDone }) {
  const [balance, setBalance] = useState('');
  const [fee, setFee] = useState('');
  const { busy, error, run } = useAction();
  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      await api('/accounts/start', { method: 'POST', body: { openingBalance: Number(balance || 0), feePercent: Number(fee || 0) } });
      announce();
      onDone();
    });
  };
  return (
    <form className="card" onSubmit={submit} style={{ maxWidth: 640 }}>
      <h3>Start accounts</h3>
      <p className="muted">
        From today, every order that ships takes stock off and is recorded as a sale. Flipkart's payment is added to your bank balance 15 days after shipping,
        and every return or cancellation asks you what to deduct. Older orders are not counted.
      </p>
      <label>Current bank balance (₹)</label>
      <input type="number" step="0.01" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0" required />
      <label>Flipkart fees taken from each payment (%)</label>
      <input type="number" step="0.01" min="0" max="99" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="Commission, shipping and other fees, for example 15" />
      <div className="muted small">Your opening stock is taken from the stock Flipkart shows now. You can set each product's cost price in Inventory.</div>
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
  const way = useLoad('/accounts/settlements?status=pending');

  if (error) return <ErrorBox error={error} />;
  if (!data) return <div className="muted">Loading…</div>;
  if (!data.started) return (<><h2>Accounts</h2><p className="muted">Inventory, sales, bank and profit, all following your Flipkart orders.</p><StartCard onDone={reload} /></>);

  const s = data.summary;
  const next = (way.data || []).slice(0, 5);
  return (
    <>
      <div className="row between">
        <div>
          <h2>Accounts overview</h2>
          <div className="muted">Started {dShort(data.settings.startedAt)}. Payments arrive {data.settings.settlementDays} days after shipping.</div>
        </div>
        <RangeSelect value={days} onChange={setDays} />
      </div>

      {data.openActions > 0 && (
        <div className="errbox">{data.openActions} return{data.openActions > 1 ? 's or cancellations' : ' or cancellation'} waiting for your answer. A window will ask for them.</div>
      )}

      <div className="grid stats">
        <Stat label="Bank balance" value={money(data.balance)} icon="bank" sub="Right now" />
        <Stat label="Sales" value={money(s.revenue)} icon="cart" sub={`${s.orders} orders shipped`} />
        <Stat label={s.netProfit < 0 ? 'Loss' : 'Net profit'} value={money(s.netProfit)} icon="rupee" tone={s.netProfit < 0 ? 'bad' : ''} sub="After cost, fees, expenses, returns" />
        <Stat label="Expenses" value={money(s.expenses)} icon="receipt" />
        <Stat label="Stock value" value={money(data.stockValue)} icon="products" sub={data.lowStock ? `${data.lowStock} running low` : 'At cost price'} tone={data.lowStock ? 'warn' : ''} />
        <Stat label="Money on the way" value={money(data.pending.amount)} icon="clock" sub={`${data.pending.count} payments waiting`} />
        <Stat label="Invested" value={money(data.investment.invested - data.investment.withdrawn)} icon="rupee" sub="Put in minus taken out" />
      </div>

      <div className="card">
        <h3>Sales, cost and profit by month</h3>
        {data.series.length === 0 ? (
          <div className="muted small">Nothing to show yet. Sales appear here once orders ship.</div>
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
        <div className="row between"><h3 style={{ margin: 0 }}>Next payments from Flipkart</h3><Link to="/accounts/bank" className="btn mini">See all</Link></div>
        {next.length === 0 ? (
          <div className="muted small">No payments waiting. Shipped orders appear here with the day Flipkart pays.</div>
        ) : (
          <table>
            <thead><tr><th>Order</th><th>Shipped</th><th>Expected</th><th>Amount</th></tr></thead>
            <tbody>
              {next.map((p) => (
                <tr key={p._id}><td>{p.orderId || p.shipmentId}</td><td>{dShort(p.shippedAt)}</td><td>{dShort(p.expectedAt)}</td><td>{money(p.net)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
