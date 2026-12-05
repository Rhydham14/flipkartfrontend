import { useEffect, useState } from 'react';
import { api } from '../api';
import { ErrorBox, useAction } from './ui.jsx';
import { CHANGED, announce, money } from '../pages/accounts/shared.jsx';

const POLL_MS = 15000;

const WHAT = { return: 'Return received', cancel: 'Order cancelled' };

function Question({ a, more }) {
  const [restock, setRestock] = useState(true);
  const [qty, setQty] = useState(() => Object.fromEntries(a.items.map((i) => [i.sku, String(i.quantity)])));
  const [amount, setAmount] = useState(String(a.suggestedAmount || 0));
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  const canRestock = a.kind === 'return' || a.hadSale; // a cancelled order that never shipped never left the shelf

  const paid = a.settlementStatus === 'received';
  const pending = a.settlementStatus === 'pending';

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      await api(`/accounts/actions/${a._id}/resolve`, {
        method: 'POST',
        body: { restock: canRestock && restock, quantities: Object.fromEntries(Object.entries(qty).map(([k, v]) => [k, Number(v)])), amount: Number(amount || 0), note },
      });
      announce();
    });
  };

  return (
    <div className="drawer-bg gate" role="alertdialog" aria-modal="true" aria-label={WHAT[a.kind]}>
      <form className="drawer" onSubmit={save} style={{ borderTop: '5px solid var(--warn)' }}>
        <div className="row between">
          <h3 style={{ margin: 0 }}>{WHAT[a.kind]}</h3>
          {more > 0 && <span className="tag soon">{more} more after this</span>}
        </div>
        <div className="muted small">Order {a.orderId || '—'}{a.reason ? ` · ${a.reason}` : ''}</div>
        <div style={{ margin: '12px 0', fontWeight: 650 }}>{a.title}</div>
        <div>{a.items.map((i) => <span key={i.sku} className="chip">{i.title || i.sku} ×{i.quantity}</span>)}</div>

        <div className="infobox">
          {paid && <>Flipkart already paid you for this order. Enter what is being taken back or refunded so your bank balance stays right.</>}
          {pending && <>Flipkart has not paid for this order yet, so the expected payment is cancelled automatically. Enter an amount only if Flipkart charges a fee or penalty.</>}
          {!paid && !pending && <>There is no payment record for this order. Enter an amount only if Flipkart is charging you.</>}
        </div>

        {canRestock ? (
          <>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
              The product came back in good condition: add it back to my stock
            </label>
            {restock && a.items.map((i) => (
              <div className="row" key={i.sku} style={{ marginBottom: 4 }}>
                <span className="muted small" style={{ flex: 1 }}>{i.title || i.sku}: how many back?</span>
                <input type="number" min="0" max={i.quantity} value={qty[i.sku]} style={{ width: 80 }} onChange={(e) => setQty({ ...qty, [i.sku]: e.target.value })} />
              </div>
            ))}
          </>
        ) : (
          <div className="muted small">This order never shipped, so your stock does not change.</div>
        )}

        <label>Amount to deduct from my bank account (₹)</label>
        <input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        <div className="muted small">Return fee, penalty, or the payment Flipkart takes back. Enter 0 if nothing is deducted.</div>
        <label>Note (optional)</label>
        <input value={note} onChange={(e) => setNote(e.target.value)} />
        <ErrorBox error={error} />
        <div className="row" style={{ marginTop: 14 }}>
          <button className="primary" disabled={busy}>{busy ? 'Saving…' : Number(amount) > 0 ? `Save and deduct ${money(amount)}` : 'Save, nothing to deduct'}</button>
        </div>
      </form>
    </div>
  );
}

// Returns and cancellations must be answered before carrying on, so this window cannot be closed without saving.
export default function ActionGate({ enabled }) {
  const [list, setList] = useState([]);

  useEffect(() => {
    if (!enabled) return;
    let off = false;
    const load = () => api('/accounts/actions').then((r) => { if (!off && Array.isArray(r)) setList(r); }).catch(() => {});
    load();
    const t = setInterval(load, POLL_MS);
    window.addEventListener(CHANGED, load);
    return () => { off = true; clearInterval(t); window.removeEventListener(CHANGED, load); };
  }, [enabled]);

  if (!enabled || list.length === 0) return null;
  return <Question key={list[0]._id} a={list[0]} more={list.length - 1} />;
}
