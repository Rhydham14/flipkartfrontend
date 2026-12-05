import { useState } from 'react';
import { api } from '../../api';
import Icon from '../../components/icons.jsx';
import { Empty, ErrorBox, Stat, useAction } from '../../components/ui.jsx';
import { Modal, RangeSelect, announce, dShort, money, rangeQuery, today, useLoad } from './shared.jsx';

function AddSaleDialog({ onClose }) {
  const { data: inv } = useLoad('/accounts/inventory');
  const products = inv || [];
  const [date, setDate] = useState(today());
  const [orderId, setOrderId] = useState('');
  const [fee, setFee] = useState('');
  const [note, setNote] = useState('');
  const [paidToBank, setPaidToBank] = useState(true);
  const [lines, setLines] = useState([{ sku: '', title: '', quantity: '1', price: '' }]);
  const { busy, error, run } = useAction();

  const updateLine = (idx, patch) => setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  const pickProduct = (idx, sku) => {
    const p = products.find((x) => x.sku === sku);
    const qty = Number(lines[idx]?.quantity || 1);
    const autoPrice = p && p.bankSettlement > 0 ? String(Math.round(p.bankSettlement * qty * 100) / 100) : lines[idx]?.price || '';
    updateLine(idx, { sku, title: p ? p.title : '', price: autoPrice });
  };
  const changeQty = (idx, nextQty) => {
    const l = lines[idx];
    const p = products.find((x) => x.sku === l.sku);
    const patch = { quantity: nextQty };
    if (p && p.bankSettlement > 0) {
      const prevAuto = Math.round(p.bankSettlement * (Number(l.quantity) || 0) * 100) / 100;
      if (l.price === '' || Number(l.price) === prevAuto) {
        patch.price = String(Math.round(p.bankSettlement * (Number(nextQty) || 0) * 100) / 100);
      }
    }
    updateLine(idx, patch);
  };
  const addLine = () => setLines((ls) => [...ls, { sku: '', title: '', quantity: '1', price: '' }]);
  const removeLine = (idx) => setLines((ls) => ls.filter((_, i) => i !== idx));

  const totalAmount = lines.reduce((a, l) => a + (Number(l.price) || 0), 0);
  const totalCost = lines.reduce((a, l) => {
    const p = products.find((x) => x.sku === l.sku);
    return a + (p?.costPrice || 0) * (Number(l.quantity) || 0);
  }, 0);
  const feeNum = Number(fee || 0);

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      await api('/accounts/sales', {
        method: 'POST',
        body: {
          date,
          orderId,
          fee: feeNum,
          note,
          paidToBank,
          items: lines.map((l) => ({
            sku: l.sku,
            title: l.title,
            quantity: Number(l.quantity || 1),
            price: Number(l.price || 0),
          })),
        },
      });
      announce();
      onClose();
    });
  };

  return (
    <Modal title="Record a sale" onClose={onClose} wide>
      <form onSubmit={save}>
        <div className="row inline">
          <div style={{ flex: 1 }}>
            <label>Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div style={{ flex: 1 }}>
            <label>Order / Invoice ref (optional)</label>
            <input value={orderId} onChange={(e) => setOrderId(e.target.value)} placeholder="e.g. INV-1042" />
          </div>
        </div>

        <label style={{ marginTop: 8 }}>Products sold</label>
        {lines.map((l, idx) => (
          <div className="row inline" key={idx} style={{ marginBottom: 8 }}>
            <select value={l.sku} onChange={(e) => pickProduct(idx, e.target.value)} style={{ flex: 2 }}>
              <option value="">Custom item (no stock link)</option>
              {products.map((p) => (
                <option key={p.sku} value={p.sku}>{p.title} ({p.sku}) · {p.stock} left</option>
              ))}
            </select>
            {!l.sku && (
              <input placeholder="Item name" value={l.title} onChange={(e) => updateLine(idx, { title: e.target.value })} style={{ flex: 1.5 }} required />
            )}
            <input type="number" min="1" step="1" placeholder="Qty" value={l.quantity} onChange={(e) => changeQty(idx, e.target.value)} style={{ width: 80 }} required />
            <input type="number" min="0" step="0.01" placeholder="Settlement ₹" value={l.price} onChange={(e) => updateLine(idx, { price: e.target.value })} style={{ width: 130 }} required />
            {lines.length > 1 && (
              <button type="button" className="icon-btn danger-soft" title="Remove item" aria-label="Remove item" onClick={() => removeLine(idx)}>
                <Icon name="trash" size={15} />
              </button>
            )}
          </div>
        ))}
        <button type="button" className="mini" onClick={addLine} style={{ marginBottom: 12 }}><Icon name="plus" size={14} />Add another item</button>

        <div className="row inline">
          <div style={{ flex: 1 }}>
            <label>Fees / charges (₹, optional)</label>
            <input type="number" min="0" step="0.01" placeholder="0" value={fee} onChange={(e) => setFee(e.target.value)} />
          </div>
          <div style={{ flex: 2 }}>
            <label>Note (optional)</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Customer, channel, etc." />
          </div>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
          <input type="checkbox" checked={paidToBank} onChange={(e) => setPaidToBank(e.target.checked)} />
          Add net amount ({money(Math.max(0, totalAmount - feeNum))}) to Bank balance
        </label>

        <div className="infobox" style={{ marginTop: 10 }}>
          Sale: <b>{money(totalAmount)}</b> · Cost: <b>{money(totalCost)}</b> · Est. profit: <b>{money(totalAmount - totalCost - feeNum)}</b>
        </div>

        <ErrorBox error={error} />
        <div className="row" style={{ marginTop: 14 }}>
          <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save sale'}</button>
        </div>
      </form>
    </Modal>
  );
}

function ReturnDialog({ sale, onClose }) {
  const [date, setDate] = useState(today());
  const [restock, setRestock] = useState(true);
  const [qty, setQty] = useState(() => Object.fromEntries((sale.items || []).filter((i) => i.sku).map((i) => [i.sku, String(i.quantity || 1)])));
  const [refundAmount, setRefundAmount] = useState(String(sale.paidToBank !== false ? Math.max(0, (sale.amount || 0) - (sale.fee || 0)) : 0));
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();

  const stockItems = (sale.items || []).filter((i) => i.sku);
  const save = (e) => {
    e.preventDefault();
    run(async () => {
      await api(`/accounts/sales/${sale._id}/return`, {
        method: 'POST',
        body: {
          date,
          restock,
          quantities: Object.fromEntries(Object.entries(qty).map(([k, v]) => [k, Number(v)])),
          refundAmount: Number(refundAmount || 0),
          note,
        },
      });
      announce();
      onClose();
    });
  };

  return (
    <Modal title={`Record return: ${sale.orderId || sale.shipmentId}`} onClose={onClose}>
      <form onSubmit={save}>
        <label>Return date</label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />

        {stockItems.length > 0 && (
          <>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
              <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
              Add returned items back to Inventory stock
            </label>
            {restock && stockItems.map((i) => (
              <div className="row" key={i.sku} style={{ marginBottom: 4 }}>
                <span className="muted small" style={{ flex: 1 }}>{i.title || i.sku}: how many back?</span>
                <input type="number" min="0" max={i.quantity} value={qty[i.sku] ?? '0'} style={{ width: 80 }} onChange={(e) => setQty({ ...qty, [i.sku]: e.target.value })} />
              </div>
            ))}
          </>
        )}

        <label>Refund / deduction from bank (₹)</label>
        <input type="number" min="0" step="0.01" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} required />
        <div className="muted small">Enter 0 if no money is being deducted from your bank balance.</div>

        <label>Note (optional)</label>
        <input value={note} onChange={(e) => setNote(e.target.value)} />
        <ErrorBox error={error} />
        <div className="row" style={{ marginTop: 14 }}>
          <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Confirm return'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Sales() {
  const [days, setDays] = useState('30');
  const { data, error } = useLoad(`/accounts/sales?${rangeQuery(days)}`);
  const [dlg, setDlg] = useState(null); // { kind: 'add' | 'return', sale }
  const del = useAction();

  const remove = (s) => confirm(`Delete sale "${s.orderId || s.shipmentId}"? Its stock and bank entries will be reversed.`) && del.run(async () => {
    await api(`/accounts/sales/${s._id}`, { method: 'DELETE' });
    announce();
  });

  if (error) return <ErrorBox error={error} />;
  if (!data) return <div className="muted">Loading…</div>;
  const t = data.totals;
  return (
    <>
      <div className="row between">
        <div><h2>Sales</h2><div className="muted">Record your sales and returns manually, with stock cost and profit.</div></div>
        <div className="row">
          <RangeSelect value={days} onChange={setDays} />
          <button className="primary" onClick={() => setDlg({ kind: 'add' })}><Icon name="plus" size={16} />Record sale</button>
        </div>
      </div>
      <ErrorBox error={del.error} />
      <div className="grid stats">
        <Stat label="Sales count" value={t.orders} icon="orders" />
        <Stat label="Sales" value={money(t.revenue)} icon="cart" />
        <Stat label="Cost of goods" value={money(t.cost)} icon="products" />
        <Stat label="Fees & charges" value={money(t.fees)} icon="receipt" />
        <Stat label="Profit" value={money(t.profit)} icon="rupee" tone={t.profit < 0 ? 'bad' : ''} sub="Before expenses" />
      </div>
      <div className="card">
        {data.rows.length === 0 ? <Empty>No sales in this period. Press "Record sale" to add one.</Empty> : (
          <table>
            <thead><tr><th>Date</th><th>Ref</th><th>Items</th><th>Amount</th><th>Cost</th><th>Fees</th><th>Profit</th><th></th></tr></thead>
            <tbody>
              {data.rows.map((s) => (
                <tr key={s._id || s.shipmentId} style={s.voided ? { opacity: 0.6 } : undefined}>
                  <td>{dShort(s.shippedAt)}</td>
                  <td className="mono">{s.orderId}</td>
                  <td>{(s.items || []).map((i) => `${i.title || i.sku} ×${i.quantity}`).join(', ')}</td>
                  <td>{money(s.amount)}</td>
                  <td>{money(s.cost)}</td>
                  <td>{money(s.fee)}</td>
                  <td className={s.profit < 0 ? 'bad-t' : 'green-t'}>{s.voided ? <span className="tag late">Returned</span> : money(s.profit)}</td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="actions-cell">
                      {!s.voided && (
                        <button type="button" className="icon-btn warn-soft" title="Record return" aria-label="Record return" onClick={() => setDlg({ kind: 'return', sale: s })}>
                          <Icon name="returns" size={16} />
                        </button>
                      )}
                      <button type="button" className="icon-btn danger-soft" title="Delete sale" aria-label="Delete sale" disabled={del.busy} onClick={() => remove(s)}>
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {dlg?.kind === 'add' && <AddSaleDialog onClose={() => setDlg(null)} />}
      {dlg?.kind === 'return' && <ReturnDialog sale={dlg.sale} onClose={() => setDlg(null)} />}
    </>
  );
}
