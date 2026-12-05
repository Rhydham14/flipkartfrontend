import { useState } from 'react';
import { Empty, ErrorBox, Stat } from '../../components/ui.jsx';
import { RangeSelect, dShort, money, rangeQuery, useLoad } from './shared.jsx';

function Payment({ s }) {
  if (!s.settlement) return <span className="muted">—</span>;
  const p = s.settlement;
  if (p.status === 'received') return <span className="tag good">Received {dShort(p.receivedAt)}</span>;
  if (p.status === 'voided') return <span className="tag late">Cancelled</span>;
  return <span className="tag soon">Due {dShort(p.expectedAt)}</span>;
}

export default function Sales() {
  const [days, setDays] = useState('30');
  const { data, error } = useLoad(`/accounts/sales?${rangeQuery(days)}`);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <div className="muted">Loading…</div>;
  const t = data.totals;
  return (
    <>
      <div className="row between">
        <div><h2>Sales</h2><div className="muted">Every order that shipped after accounts started, with its cost and profit.</div></div>
        <RangeSelect value={days} onChange={setDays} />
      </div>
      <div className="grid stats">
        <Stat label="Orders" value={t.orders} icon="orders" />
        <Stat label="Sales" value={money(t.revenue)} icon="cart" />
        <Stat label="Cost of goods" value={money(t.cost)} icon="products" />
        <Stat label="Flipkart fees" value={money(t.fees)} icon="receipt" />
        <Stat label="Profit" value={money(t.profit)} icon="rupee" tone={t.profit < 0 ? 'bad' : ''} sub="Before expenses" />
      </div>
      <div className="card">
        {data.rows.length === 0 ? <Empty>No sales in this period. A sale is recorded when an order ships.</Empty> : (
          <table>
            <thead><tr><th>Shipped</th><th>Order</th><th>Items</th><th>Amount</th><th>Cost</th><th>Fees</th><th>Profit</th><th>Payment</th></tr></thead>
            <tbody>
              {data.rows.map((s) => (
                <tr key={s.shipmentId} style={s.voided ? { opacity: 0.55 } : undefined}>
                  <td>{dShort(s.shippedAt)}</td>
                  <td className="mono">{s.orderId}</td>
                  <td>{s.items.map((i) => `${i.title || i.sku} ×${i.quantity}`).join(', ')}</td>
                  <td>{money(s.amount)}</td>
                  <td>{money(s.cost)}</td>
                  <td>{money(s.fee)}</td>
                  <td className={s.profit < 0 ? 'bad-t' : 'green-t'}>{s.voided ? <span className="tag late">Returned / cancelled</span> : money(s.profit)}</td>
                  <td><Payment s={s} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
