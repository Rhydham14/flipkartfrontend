import { useState } from 'react';
import { api } from '../../api';
import Icon from '../../components/icons.jsx';
import { Empty, ErrorBox, Stat, useAction } from '../../components/ui.jsx';
import { Modal, announce, dShort, money, today, useLoad } from './shared.jsx';

const MOVE = { opening: 'Opening stock', sale: 'Sold', return: 'Returned', cancel_restock: 'Cancelled, back in stock', purchase: 'Bought', adjust: 'Adjusted', damage: 'Damaged / lost' };
const round = (n) => Math.round((Number(n) || 0) * 100) / 100;

function EditProduct({ item, onClose }) {
  const [f, setF] = useState({
    title: item.title || '',
    costPrice: String(item.costPrice ?? 0),
    bankSettlement: String(item.bankSettlement ?? 0),
    reorderLevel: String(item.reorderLevel ?? 0),
  });
  const [stockMode, setStockMode] = useState('');
  const [moveDate, setMoveDate] = useState(today());
  const [qty, setQty] = useState('');
  const [amount, setAmount] = useState('');
  const [amountEdited, setAmountEdited] = useState(false);
  const [paidFromBank, setPaidFromBank] = useState(true);
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const cost = Number(f.costPrice || 0);
  const settlement = Number(f.bankSettlement || 0);
  const unitProfit = round(settlement - cost);
  const autoPurchaseAmt = round((Number(qty) || 0) * cost);
  const purchaseAmt = amountEdited ? Number(amount || 0) : autoPurchaseAmt;

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      await api(`/accounts/inventory/${encodeURIComponent(item.sku)}`, {
        method: 'PATCH',
        body: {
          title: f.title,
          costPrice: Number(f.costPrice || 0),
          bankSettlement: Number(f.bankSettlement || 0),
          reorderLevel: Number(f.reorderLevel || 0),
        },
      });
      if (stockMode) {
        const n = Math.abs(Math.trunc(Number(qty)));
        if (!Number.isFinite(n) || n <= 0) throw new Error('Enter how many units to adjust.');
        const sign = stockMode === 'purchase' || stockMode === 'return' || stockMode === 'adjust_add' ? 1 : -1;
        const type = stockMode.startsWith('adjust_') ? 'adjust' : stockMode;
        await api(`/accounts/inventory/${encodeURIComponent(item.sku)}/adjust`, {
          method: 'POST',
          body: {
            qty: sign * n,
            type,
            date: moveDate,
            note,
            ...(type === 'purchase' ? { amount: purchaseAmt, paidFromBank } : {}),
          },
        });
      }
      announce();
      onClose();
    });
  };

  return (
    <Modal title="Edit product" onClose={onClose}>
      <form onSubmit={save}>
        <div className="muted small mono" style={{ marginBottom: 10 }}>SKU: {item.sku}</div>
        <label>Name</label>
        <input value={f.title} onChange={set('title')} required autoFocus />
        <div className="row inline">
          <div style={{ flex: 1 }}>
            <label>Purchase cost per unit (₹)</label>
            <input type="number" min="0" step="0.01" value={f.costPrice} onChange={set('costPrice')} required />
          </div>
          <div style={{ flex: 1 }}>
            <label>Bank settlement per unit (₹, optional)</label>
            <input type="number" min="0" step="0.01" value={f.bankSettlement} onChange={set('bankSettlement')} />
          </div>
        </div>
        <div className="infobox" style={{ marginTop: 8, marginBottom: 10 }}>
          Profit per unit (Bank settlement − Purchase cost):{' '}
          <b className={unitProfit < 0 ? 'bad-t' : 'green-t'}>{money(unitProfit)}</b>
        </div>
        <label>Warn me when stock is at or below</label>
        <input type="number" min="0" step="1" value={f.reorderLevel} onChange={set('reorderLevel')} />

        <div className="card" style={{ marginTop: 14, marginBottom: 8, padding: 14 }}>
          <div className="row between" style={{ marginBottom: 6 }}>
            <b>Stock adjustment</b>
            <span className="muted small">In stock now: <b>{item.stock}</b></span>
          </div>
          <select
            value={stockMode}
            onChange={(e) => {
              setStockMode(e.target.value);
              setAmountEdited(false);
              setAmount('');
            }}
            style={{ width: '100%' }}
          >
            <option value="">No stock change</option>
            <option value="purchase">Bought more (add)</option>
            <option value="return">Customer return (add back)</option>
            <option value="adjust_add">Count correction (add)</option>
            <option value="adjust_sub">Count correction (remove)</option>
            <option value="damage">Damaged or lost (remove)</option>
          </select>
          {stockMode && (
            <>
              <div className="row inline" style={{ marginTop: 8 }}>
                <div style={{ flex: 1 }}>
                  <label>Date</label>
                  <input type="date" value={moveDate} onChange={(e) => setMoveDate(e.target.value)} required />
                </div>
                <div style={{ flex: 1 }}>
                  <label>Units</label>
                  <input type="number" min="1" step="1" value={qty} onChange={(e) => setQty(e.target.value)} required />
                </div>
              </div>
              {stockMode === 'purchase' && (
                <>
                  <label>Total purchase cost (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={amountEdited ? amount : String(autoPurchaseAmt || '')}
                    placeholder={String(autoPurchaseAmt || 0)}
                    onChange={(e) => { setAmountEdited(true); setAmount(e.target.value); }}
                  />
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                    <input type="checkbox" checked={paidFromBank} onChange={(e) => setPaidFromBank(e.target.checked)} />
                    Deduct {money(purchaseAmt)} from Bank balance (not counted as expense until sold)
                  </label>
                </>
              )}
              <label>Note (optional)</label>
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Restock batch, damaged unit" />
            </>
          )}
        </div>

        <ErrorBox error={error} />
        <div className="row" style={{ marginTop: 14 }}>
          <button className="primary" disabled={busy}>
            <Icon name="check" size={16} />{busy ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function History({ item, onClose }) {
  const { data } = useLoad(`/accounts/inventory/${encodeURIComponent(item.sku)}/moves`);
  const del = useAction();

  const undo = (m) => confirm('Undo this stock entry? Stock and any linked bank purchase payment will be reversed.') && del.run(async () => {
    await api(`/accounts/inventory/${encodeURIComponent(item.sku)}/moves/${m._id}`, { method: 'DELETE' });
    announce();
  });

  return (
    <Modal title={`History: ${item.title}`} onClose={onClose} wide>
      <ErrorBox error={del.error} />
      {!data ? <div className="muted">Loading…</div> : data.length === 0 ? <div className="muted">No stock changes yet.</div> : (
        <table>
          <thead><tr><th>Date</th><th>What</th><th>Units</th><th>Unit cost</th><th>Note</th><th></th></tr></thead>
          <tbody>
            {data.map((m) => {
              const canUndo = String(m.ref || '').startsWith('manual:');
              return (
                <tr key={m._id}>
                  <td>{dShort(m.at)}</td>
                  <td>{MOVE[m.type] || m.type}</td>
                  <td className={m.qty < 0 ? 'bad-t' : 'green-t'}>{m.qty > 0 ? '+' : ''}{m.qty}</td>
                  <td>{money(m.unitCost)}</td>
                  <td className="muted">{m.note}</td>
                  <td style={{ textAlign: 'right' }}>
                    {canUndo && (
                      <button type="button" className="icon-btn danger-soft" title="Undo entry" aria-label="Undo entry" disabled={del.busy} onClick={() => undo(m)}>
                        <Icon name="trash" size={15} />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Modal>
  );
}

function AddProduct({ onClose }) {
  const [f, setF] = useState({ sku: '', title: '', stock: '', costPrice: '', bankSettlement: '', reorderLevel: '' });
  const [paidFromBank, setPaidFromBank] = useState(false);
  const { busy, error, run } = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const cost = Number(f.costPrice || 0);
  const stockNum = Math.floor(Number(f.stock || 0));
  const settlement = Number(f.bankSettlement || 0);
  const unitProfit = round(settlement - cost);
  const openingTotal = round(Math.max(0, stockNum) * Math.max(0, cost));
  const hasPrices = f.costPrice !== '' || f.bankSettlement !== '';

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      await api('/accounts/inventory', {
        method: 'POST',
        body: {
          ...f,
          stock: Number(f.stock || 0),
          costPrice: Number(f.costPrice || 0),
          bankSettlement: Number(f.bankSettlement || 0),
          reorderLevel: Number(f.reorderLevel || 0),
          paidFromBank: openingTotal > 0 && paidFromBank,
        },
      });
      announce();
      onClose();
    });
  };
  return (
    <Modal title="Add a product" onClose={onClose}>
      <form onSubmit={save}>
        <label>SKU</label><input value={f.sku} onChange={set('sku')} required autoFocus />
        <label>Name</label><input value={f.title} onChange={set('title')} />
        <label>Units in stock now</label><input type="number" min="0" value={f.stock} onChange={set('stock')} />
        <div className="row inline">
          <div style={{ flex: 1 }}>
            <label>Purchase cost per unit (₹)</label>
            <input type="number" min="0" step="0.01" value={f.costPrice} onChange={set('costPrice')} />
          </div>
          <div style={{ flex: 1 }}>
            <label>Bank settlement per unit (₹, optional)</label>
            <input type="number" min="0" step="0.01" value={f.bankSettlement} onChange={set('bankSettlement')} />
          </div>
        </div>
        {hasPrices && (
          <div className="infobox" style={{ marginTop: 8, marginBottom: 10 }}>
            Profit per unit (Bank settlement − Purchase cost):{' '}
            <b className={unitProfit < 0 ? 'bad-t' : 'green-t'}>{money(unitProfit)}</b>
          </div>
        )}
        {openingTotal > 0 && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, marginBottom: 8 }}>
            <input type="checkbox" checked={paidFromBank} onChange={(e) => setPaidFromBank(e.target.checked)} />
            Deduct opening stock purchase ({money(openingTotal)}) from Bank balance
          </label>
        )}
        <label>Warn me when stock is at or below</label><input type="number" min="0" value={f.reorderLevel} onChange={set('reorderLevel')} />
        <ErrorBox error={error} />
        <div className="row" style={{ marginTop: 14 }}>
          <button className="primary" disabled={busy}><Icon name="plus" size={16} />{busy ? 'Adding…' : 'Add product'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Inventory() {
  const { data, error } = useLoad('/accounts/inventory');
  const [q, setQ] = useState('');
  const [dlg, setDlg] = useState(null); // { kind: 'edit' | 'history' | 'add', item }
  const del = useAction();

  const remove = (item) => confirm(`Delete "${item.title || item.sku}" from Inventory?`) && del.run(async () => {
    await api(`/accounts/inventory/${encodeURIComponent(item.sku)}`, { method: 'DELETE' });
    announce();
  });

  if (error) return <ErrorBox error={error} />;
  if (!data) return <div className="muted">Loading…</div>;
  const rows = data.filter((i) => !q || (i.title + ' ' + i.sku).toLowerCase().includes(q.toLowerCase()));
  const units = data.reduce((a, i) => a + Math.max(0, i.stock), 0);
  const value = round(data.reduce((a, i) => a + i.value, 0));
  const estProfit = round(data.reduce((a, i) => a + ((i.bankSettlement || 0) > 0 ? Math.max(0, i.stock) * ((i.bankSettlement || 0) - (i.costPrice || 0)) : 0), 0));
  const missing = data.filter((i) => !i.costPrice || !i.bankSettlement).length;

  return (
    <>
      <div className="row between">
        <div><h2>Inventory</h2><div className="muted">Manage stock, purchase cost, bank settlement, and per-unit profit (Bank settlement − Purchase cost).</div></div>
        <div className="row">
          <button className="primary" onClick={() => setDlg({ kind: 'add' })}><Icon name="plus" size={16} />Add product</button>
        </div>
      </div>
      <ErrorBox error={del.error} />
      <div className="grid stats">
        <Stat label="Products" value={data.length} icon="products" />
        <Stat label="Units in stock" value={units} icon="bag" />
        <Stat label="Stock value" value={money(value)} icon="rupee" sub="At purchase cost" />
        <Stat label="Est. stock profit" value={money(estProfit)} icon="traffic" tone={estProfit < 0 ? 'bad' : ''} sub="Bank settlement − purchase cost" />
        <Stat label="Missing pricing" value={missing} icon="clock" tone={missing ? 'warn' : ''} sub={missing ? 'Set purchase cost & settlement' : 'All set'} />
      </div>
      <input className="search" placeholder="Search by name or SKU" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="card">
        {rows.length === 0 ? <Empty>No products yet. Press "Add product" to add your first SKU.</Empty> : (
          <table>
            <thead><tr><th>Product</th><th>In stock</th><th>Purchase cost</th><th>Bank settlement</th><th>Profit / unit</th><th>Stock value</th><th>Warn at</th><th></th></tr></thead>
            <tbody>
              {rows.map((i) => {
                const cost = i.costPrice || 0;
                const settlement = i.bankSettlement || 0;
                const unitProfit = round(settlement - cost);
                const hasPricing = cost > 0 || settlement > 0;
                return (
                  <tr key={i.sku}>
                    <td><b>{i.title}</b><div className="muted small mono">{i.sku}</div></td>
                    <td>{i.stock} {i.low && <span className="tag late">Low</span>}</td>
                    <td>{money(cost)}</td>
                    <td>{money(settlement)}</td>
                    <td className={!hasPricing ? 'muted' : unitProfit < 0 ? 'bad-t' : 'green-t'}>
                      {hasPricing ? money(unitProfit) : '—'}
                    </td>
                    <td>{money(i.value)}</td>
                    <td>{i.reorderLevel}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="actions-cell">
                        <button type="button" className="icon-btn ghost" title="Edit product & stock" aria-label="Edit product" onClick={() => setDlg({ kind: 'edit', item: i })}>
                          <Icon name="edit" size={16} />
                        </button>
                        <button type="button" className="icon-btn ghost" title="Stock history" aria-label="Stock history" onClick={() => setDlg({ kind: 'history', item: i })}>
                          <Icon name="history" size={16} />
                        </button>
                        <button type="button" className="icon-btn danger-soft" title="Delete product" aria-label="Delete product" disabled={del.busy} onClick={() => remove(i)}>
                          <Icon name="trash" size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {dlg?.kind === 'edit' && <EditProduct item={dlg.item} onClose={() => setDlg(null)} />}
      {dlg?.kind === 'history' && <History item={dlg.item} onClose={() => setDlg(null)} />}
      {dlg?.kind === 'add' && <AddProduct onClose={() => setDlg(null)} />}
    </>
  );
}
