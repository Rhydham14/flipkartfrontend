import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ErrorBox } from '../../components/ui.jsx';
import { RangeSelect, money, rangeQuery, useLoad } from './shared.jsx';

const Line = ({ label, value, sign, strong, note }) => (
  <tr style={strong ? { fontWeight: 750 } : undefined}>
    <td>{sign && <span className="muted">{sign} </span>}{label}{note && <div className="muted small" style={{ fontWeight: 400 }}>{note}</div>}</td>
    <td style={{ textAlign: 'right' }} className={strong ? (value < 0 ? 'bad-t' : 'green-t') : ''}>{money(value)}</td>
  </tr>
);

export default function ProfitLoss() {
  const [days, setDays] = useState('30');
  const { data, error } = useLoad(`/accounts/pnl?${rangeQuery(days)}`);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <div className="muted">Loading…</div>;
  const s = data.summary;
  return (
    <>
      <div className="row between">
        <div><h2>Profit & loss</h2><div className="muted">What you earned, what it cost, and what is left.</div></div>
        <RangeSelect value={days} onChange={setDays} />
      </div>
      <div className="card" style={{ maxWidth: 640 }}>
        <table>
          <tbody>
            <Line label="Sales" value={s.revenue} note={`${s.orders} sales (returned sales are excluded)`} />
            <Line label="Cost of goods sold" value={s.cogs} sign="−" note="Cost price of items sold, less returned stock" />
            <Line label="Gross profit" value={s.grossProfit} strong />
            <Line label="Fees & charges" value={s.fees} sign="−" />
            <Line label="Expenses" value={s.expenses} sign="−" />
            <Line label="Returns & refunds" value={s.returnsAndPenalties} sign="−" note="Refunds and deductions recorded on returns" />
            <Line label="Damaged / lost stock" value={s.stockLoss || 0} sign="−" note="Purchase cost of units marked damaged or lost" />
            <Line label={s.netProfit < 0 ? 'Net loss' : 'Net profit'} value={s.netProfit} strong />
          </tbody>
        </table>
      </div>
      <div className="card">
        <h3>By month</h3>
        {data.series.length === 0 ? <div className="muted small">Nothing yet.</div> : (
          <>
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={data.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => money(v)} /><Legend />
                  <Bar isAnimationActive={false} dataKey="revenue" name="Sales" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                  <Bar isAnimationActive={false} dataKey="netProfit" name="Net profit" fill="#22c55e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <table>
              <thead><tr><th>Month</th><th>Sales</th><th>Cost</th><th>Fees</th><th>Expenses</th><th>Returns</th><th>Damage</th><th>Net</th></tr></thead>
              <tbody>
                {data.series.map((m) => (
                  <tr key={m.month}><td>{m.month}</td><td>{money(m.revenue)}</td><td>{money(m.cogs)}</td><td>{money(m.fees)}</td><td>{money(m.expenses)}</td><td>{money(m.returnsAndPenalties)}</td><td>{money(m.stockLoss || 0)}</td><td className={m.netProfit < 0 ? 'bad-t' : 'green-t'}>{money(m.netProfit)}</td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </>
  );
}
