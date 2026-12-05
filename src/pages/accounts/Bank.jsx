import { useState } from 'react';
import { api } from '../../api';
import { Empty, ErrorBox, Stat, useAction } from '../../components/ui.jsx';
import { announce, dShort, money, today, useLoad } from './shared.jsx';

const CAT = { settlement: ['Flipkart payment', 'good'], return_debit: ['Return', 'late'], cancel_debit: ['Cancellation', 'late'], expense: ['Expense', 'soon'], investment: ['Investment', 'info'], withdrawal: ['Withdrawal', 'soon'], other: ['Other', 'info'] };

function Waiting({ s, onChange }) {
  const [net, setNet] = useState(String(s.net));
  const edit = useAction();
  const recv = useAction();
  const due = new Date(s.expectedAt) <= new Date();
  return (
    <tr>
      <td className="mono">{s.orderId || s.shipmentId}</td>
      <td>{dShort(s.shippedAt)}</td>
      <td>{dShort(s.expectedAt)} {due && <span className="tag soon">Due</span>}</td>
      <td>
        <div className="row" style={{ marginBottom: 0 }}>
          <input type="number" step="0.01" min="0" value={net} onChange={(e) => setNet(e.target.value)} style={{ width: 110, marginBottom: 0 }} />
          {Number(net) !== s.net && <button className="mini" disabled={edit.busy} onClick={() => edit.run(async () => { await api('/accounts/settlements/' + s._id, { method: 'PATCH', body: { net: Number(net) } }); onChange(); })}>Save</button>}
        </div>
        <div className="muted small">Order total {money(s.gross)}</div>
      </td>
      <td><button className="mini" disabled={recv.busy} onClick={() => confirm('Mark this payment as received now? It will be added to your bank balance.') && recv.run(async () => { await api(`/accounts/settlements/${s._id}/receive`, { method: 'POST', body: {} }); onChange(); })}>Mark received</button></td>
    </tr>
  );
}

export default function Bank() {
  const bank = useLoad('/accounts/bank');
  const wait = useLoad('/accounts/settlements?status=pending');
  const [fee, setFee] = useState(null);
  const [f, setF] = useState({ type: 'credit', date: today(), amount: '', note: '' });
  const add = useAction();
  const del = useAction();
  const fees = useAction();
  const change = () => announce();

  if (bank.error) return <ErrorBox error={bank.error} />;
  if (!bank.data) return <div className="muted">Loading…</div>;
  const b = bank.data;
  const feeValue = fee ?? String(b.feePercent);
  const waiting = wait.data || [];
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <>
      <h2>Bank & settlements</h2>
      <div className="muted" style={{ marginBottom: 14 }}>Flipkart's payments are added here by themselves when they fall due. Everything you pay or take out shows too.</div>
      <div className="grid stats">
        <Stat label="Bank balance" value={money(b.balance)} icon="bank" tone={b.balance < 0 ? 'bad' : ''} sub={`Started with ${money(b.openingBalance)}`} />
        <Stat label="Money on the way" value={money(waiting.reduce((a, s) => a + s.net, 0))} icon="clock" sub={`${waiting.length} payments waiting`} />
      </div>

      <div className="card">
        <h3>Flipkart fees</h3>
        <div className="muted small">Share of each order Flipkart keeps (commission, shipping, other fees). It applies to orders shipped from now on. You can also change a single payment below.</div>
        <div className="row" style={{ marginTop: 10 }}>
          <input type="number" min="0" max="99" step="0.01" value={feeValue} onChange={(e) => setFee(e.target.value)} style={{ width: 120 }} /> %
          <button disabled={fees.busy || Number(feeValue) === b.feePercent} onClick={() => fees.run(async () => { await api('/accounts/settings', { method: 'PATCH', body: { feePercent: Number(feeValue) } }); setFee(null); announce(); })}>Save</button>
        </div>
        <ErrorBox error={fees.error} />
      </div>

      <div className="card">
        <h3>Payments waiting from Flipkart</h3>
        {waiting.length === 0 ? <div className="muted small">None. When an order ships, its payment shows here with the day it is due.</div> : (
          <table>
            <thead><tr><th>Order</th><th>Shipped</th><th>Expected</th><th>You will receive (₹)</th><th></th></tr></thead>
            <tbody>{waiting.map((s) => <Waiting key={s._id} s={s} onChange={change} />)}</tbody>
          </table>
        )}
      </div>

      <form className="card" onSubmit={(e) => { e.preventDefault(); add.run(async () => { await api('/accounts/bank/txn', { method: 'POST', body: { category: 'other', type: f.type, date: f.date, amount: Number(f.amount), note: f.note } }); setF({ ...f, amount: '', note: '' }); announce(); }); }}>
        <h3>Add a bank entry</h3>
        <div className="muted small">For anything not covered elsewhere. Investment and withdrawals go on the Investment page.</div>
        <div className="row inline" style={{ marginTop: 10 }}>
          <select value={f.type} onChange={set('type')}><option value="credit">Money in</option><option value="debit">Money out</option></select>
          <input type="date" value={f.date} onChange={set('date')} required />
          <input type="number" min="0.01" step="0.01" placeholder="Amount ₹" value={f.amount} onChange={set('amount')} required />
          <input placeholder="What is it for?" value={f.note} onChange={set('note')} />
          <button className="primary" disabled={add.busy}>Add</button>
        </div>
        <ErrorBox error={add.error || del.error} />
      </form>

      <div className="card">
        <h3>Bank ledger</h3>
        {b.txns.length === 0 ? <Empty>No entries yet.</Empty> : (
          <table>
            <thead><tr><th>Date</th><th>What</th><th>Type</th><th>Money in</th><th>Money out</th><th></th></tr></thead>
            <tbody>
              {b.txns.map((t) => {
                const [label, tone] = CAT[t.category] || CAT.other;
                const manual = !t.auto && ['investment', 'withdrawal', 'other'].includes(t.category);
                return (
                  <tr key={t._id}>
                    <td>{dShort(t.date)}</td><td>{t.note || '—'}</td><td><span className={'tag ' + tone}>{label}</span></td>
                    <td className="green-t">{t.type === 'credit' ? money(t.amount) : ''}</td>
                    <td className="bad-t">{t.type === 'debit' ? money(t.amount) : ''}</td>
                    <td>{manual && <button className="mini danger" disabled={del.busy} onClick={() => confirm('Delete this entry?') && del.run(async () => { await api('/accounts/bank/txn/' + t._id, { method: 'DELETE' }); announce(); })}>Delete</button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
