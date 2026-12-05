import { useState } from 'react';
import { api } from '../../api';
import Icon from '../../components/icons.jsx';
import { Empty, ErrorBox, Stat, useAction } from '../../components/ui.jsx';
import { announce, dShort, money, today, useLoad } from './shared.jsx';

const CAT = {
  sale: ['Sale', 'good'],
  settlement: ['Payment', 'good'],
  stock_purchase: ['Stock purchase', 'soon'],
  return_debit: ['Return / refund', 'late'],
  cancel_debit: ['Cancellation', 'late'],
  expense: ['Expense', 'soon'],
  investment: ['Investment', 'info'],
  withdrawal: ['Withdrawal', 'soon'],
  other: ['Other', 'info'],
};

export default function Bank() {
  const bank = useLoad('/accounts/bank');
  const [f, setF] = useState({ type: 'credit', date: today(), amount: '', note: '' });
  const add = useAction();
  const del = useAction();

  if (bank.error) return <ErrorBox error={bank.error} />;
  if (!bank.data) return <div className="muted">Loading…</div>;
  const b = bank.data;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <>
      <h2>Bank</h2>
      <div className="muted" style={{ marginBottom: 14 }}>Your bank balance and ledger across sales, expenses, investments, and manual entries.</div>
      <div className="grid stats">
        <Stat label="Bank balance" value={money(b.balance)} icon="bank" tone={b.balance < 0 ? 'bad' : ''} sub={`Started with ${money(b.openingBalance)}`} />
      </div>

      <form className="card" onSubmit={(e) => { e.preventDefault(); add.run(async () => { await api('/accounts/bank/txn', { method: 'POST', body: { category: 'other', type: f.type, date: f.date, amount: Number(f.amount), note: f.note } }); setF({ ...f, amount: '', note: '' }); announce(); }); }}>
        <h3>Add a bank entry</h3>
        <div className="muted small">For deposits or withdrawals not covered by Sales or Expenses. Investments go on the Investment page.</div>
        <div className="row inline" style={{ marginTop: 10 }}>
          <select value={f.type} onChange={set('type')}><option value="credit">Money in</option><option value="debit">Money out</option></select>
          <input type="date" value={f.date} onChange={set('date')} required />
          <input type="number" min="0.01" step="0.01" placeholder="Amount ₹" value={f.amount} onChange={set('amount')} required />
          <input placeholder="What is it for?" value={f.note} onChange={set('note')} />
          <button className="primary" disabled={add.busy}><Icon name="plus" size={16} />Add</button>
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
                    <td style={{ textAlign: 'right' }}>{manual && <button type="button" className="icon-btn danger-soft" title="Delete entry" aria-label="Delete entry" disabled={del.busy} onClick={() => confirm('Delete this entry?') && del.run(async () => { await api('/accounts/bank/txn/' + t._id, { method: 'DELETE' }); announce(); })}><Icon name="trash" size={16} /></button>}</td>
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
