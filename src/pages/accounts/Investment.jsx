import { useState } from 'react';
import { api } from '../../api';
import Icon from '../../components/icons.jsx';
import { Empty, ErrorBox, Stat, useAction } from '../../components/ui.jsx';
import { announce, dShort, money, today, useLoad } from './shared.jsx';

export default function Investment() {
  const { data, error } = useLoad('/accounts/investments');
  const [f, setF] = useState({ category: 'investment', date: today(), amount: '', note: '' });
  const add = useAction();
  const del = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  if (error) return <ErrorBox error={error} />;
  if (!data) return <div className="muted">Loading…</div>;
  return (
    <>
      <h2>Investment</h2>
      <div className="muted" style={{ marginBottom: 14 }}>Money you put into the business, and money you take out for yourself. It changes the bank balance but is not counted as profit or expense.</div>
      <div className="grid stats">
        <Stat label="Put in" value={money(data.invested)} icon="rupee" />
        <Stat label="Taken out" value={money(data.withdrawn)} icon="send" />
        <Stat label="Net invested" value={money(data.netInvested)} icon="bank" />
        <Stat label="Profit since start" value={money(data.allTimeProfit)} icon="traffic" tone={data.allTimeProfit < 0 ? 'bad' : ''} />
        <Stat label="Return on investment" value={data.returnPercent === null ? '—' : data.returnPercent + '%'} icon="check" sub="Profit ÷ money put in" />
      </div>

      <form className="card" onSubmit={(e) => { e.preventDefault(); add.run(async () => { await api('/accounts/bank/txn', { method: 'POST', body: { ...f, amount: Number(f.amount) } }); setF({ ...f, amount: '', note: '' }); announce(); }); }}>
        <h3>Add an entry</h3>
        <div className="row inline">
          <select value={f.category} onChange={set('category')}><option value="investment">Money put in</option><option value="withdrawal">Money taken out</option></select>
          <input type="date" value={f.date} onChange={set('date')} required />
          <input type="number" min="0.01" step="0.01" placeholder="Amount ₹" value={f.amount} onChange={set('amount')} required />
          <input placeholder="Note (optional)" value={f.note} onChange={set('note')} />
          <button className="primary" disabled={add.busy}><Icon name="plus" size={16} />Add</button>
        </div>
        <ErrorBox error={add.error || del.error} />
      </form>

      <div className="card">
        {data.rows.length === 0 ? <Empty>No entries yet.</Empty> : (
          <table>
            <thead><tr><th>Date</th><th>Type</th><th>Note</th><th>Amount</th><th></th></tr></thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r._id}>
                  <td>{dShort(r.date)}</td>
                  <td><span className={'tag ' + (r.category === 'investment' ? 'good' : 'soon')}>{r.category === 'investment' ? 'Put in' : 'Taken out'}</span></td>
                  <td className="muted">{r.note}</td>
                  <td>{money(r.amount)}</td>
                  <td style={{ textAlign: 'right' }}><button type="button" className="icon-btn danger-soft" title="Delete entry" aria-label="Delete entry" disabled={del.busy} onClick={() => confirm('Delete this entry?') && del.run(async () => { await api('/accounts/bank/txn/' + r._id, { method: 'DELETE' }); announce(); })}><Icon name="trash" size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
