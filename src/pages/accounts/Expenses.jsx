import { useState } from 'react';
import { api } from '../../api';
import Icon from '../../components/icons.jsx';
import { Empty, ErrorBox, Stat, useAction } from '../../components/ui.jsx';
import { RangeSelect, announce, dShort, money, rangeQuery, today, useLoad } from './shared.jsx';

const CATEGORIES = ['Packaging', 'Shipping', 'Advertising', 'Salary', 'Rent', 'Software', 'Other'];

export default function Expenses() {
  const [days, setDays] = useState('30');
  const { data, error } = useLoad(`/accounts/expenses?${rangeQuery(days)}`);
  const [f, setF] = useState({ date: today(), category: CATEGORIES[0], amount: '', vendor: '', note: '', paidFromBank: true });
  const add = useAction();
  const del = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const submit = (e) => {
    e.preventDefault();
    add.run(async () => {
      await api('/accounts/expenses', { method: 'POST', body: { ...f, amount: Number(f.amount) } });
      setF({ ...f, amount: '', vendor: '', note: '' });
      announce();
    });
  };

  if (error) return <ErrorBox error={error} />;
  const cats = data ? Object.entries(data.byCategory).sort((a, b) => b[1] - a[1]) : [];
  return (
    <>
      <div className="row between">
        <div><h2>Expenses</h2><div className="muted">Operating business expenses. Paid-from-bank expenses also debit your bank balance. Record stock purchases in Inventory so product costs aren't counted twice.</div></div>
        <RangeSelect value={days} onChange={setDays} />
      </div>
      <form className="card" onSubmit={submit}>
        <h3>Add an expense</h3>
        <div className="row inline">
          <input type="date" value={f.date} onChange={set('date')} required />
          <select value={f.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          <input type="number" min="0.01" step="0.01" placeholder="Amount ₹" value={f.amount} onChange={set('amount')} required />
          <input placeholder="Paid to (optional)" value={f.vendor} onChange={set('vendor')} />
          <input placeholder="Note (optional)" value={f.note} onChange={set('note')} />
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
            <input type="checkbox" checked={f.paidFromBank} onChange={set('paidFromBank')} /> Paid from bank
          </label>
          <button className="primary" disabled={add.busy}><Icon name="plus" size={16} />Add</button>
        </div>
        <ErrorBox error={add.error || del.error} />
      </form>

      {!data ? <div className="muted">Loading…</div> : (
        <>
          <div className="grid stats">
            <Stat label="Total spent" value={money(data.total)} icon="receipt" />
            {cats.slice(0, 4).map(([c, v]) => <Stat key={c} label={c} value={money(v)} icon="rupee" />)}
          </div>
          <div className="card">
            {data.rows.length === 0 ? <Empty>No expenses in this period.</Empty> : (
              <table>
                <thead><tr><th>Date</th><th>Category</th><th>Paid to</th><th>Note</th><th>Amount</th><th></th></tr></thead>
                <tbody>
                  {data.rows.map((e) => (
                    <tr key={e._id}>
                      <td>{dShort(e.date)}</td><td><span className="tag info">{e.category}</span></td><td>{e.vendor || '—'}</td><td className="muted">{e.note}</td>
                      <td>{money(e.amount)}</td>
                      <td style={{ textAlign: 'right' }}><button type="button" className="icon-btn danger-soft" title="Delete expense" aria-label="Delete expense" disabled={del.busy} onClick={() => confirm('Delete this expense?') && del.run(async () => { await api('/accounts/expenses/' + e._id, { method: 'DELETE' }); announce(); })}><Icon name="trash" size={16} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </>
  );
}
