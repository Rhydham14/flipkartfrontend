import { useState } from 'react';
import { api } from '../../api';
import { Empty, ErrorBox, Stat, useAction } from '../../components/ui.jsx';
import { Modal, announce, dShort, money, useLoad } from './shared.jsx';

const MOVE = { opening: 'Opening stock', sale: 'Sold', return: 'Returned', cancel_restock: 'Cancelled, back in stock', purchase: 'Bought', adjust: 'Adjusted', damage: 'Damaged / lost' };

// A number box that saves when you leave it.
function CellInput({ value, onSave, step = '1', width = 92 }) {
  const [v, setV] = useState(String(value ?? 0));
  return (
    <input
      type="number" step={step} min="0" value={v} style={{ width, marginBottom: 0 }}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => { if (Number(v) !== Number(value)) onSave(Number(v)); }}
    />
  );
}

function StockDialog({ item, onClose }) {
  const [qty, setQty] = useState('');
  const [type, setType] = useState('purchase');
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  const save = (e) => {
    e.preventDefault();
    run(async () => {
      const n = Math.abs(Number(qty));
      await api(`/accounts/inventory/${encodeURIComponent(item.sku)}/adjust`, { method: 'POST', body: { qty: type === 'purchase' ? n : -n, type, note } });
      announce();
      onClose();
    });
  };
  return (
    <Modal title={`Change stock: ${item.title}`} onClose={onClose}>
      <form onSubmit={save}>
        <div className="muted small">In stock now: <b>{item.stock}</b></div>
        <label>What happened?</label>
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="purchase">I bought more (add)</option>
          <option value="damage">Damaged or lost (remove)</option>
          <option value="adjust">Count correction (remove)</option>
        </select>
        <label>How many units?</label>
        <input type="number" min="1" step="1" value={qty} onChange={(e) => setQty(e.target.value)} required autoFocus />
        <label>Note (optional)</label>
        <input value={note} onChange={(e) => setNote(e.target.value)} />
        <ErrorBox error={error} />
        <div className="row" style={{ marginTop: 14 }}><button className="primary" disabled={busy}>Save</button></div>
      </form>
    </Modal>
  );
}

function History({ item, onClose }) {
  const { data } = useLoad(`/accounts/inventory/${encodeURIComponent(item.sku)}/moves`);
  return (
    <Modal title={`History: ${item.title}`} onClose={onClose} wide>
      {!data ? <div className="muted">Loading…</div> : data.length === 0 ? <div className="muted">No stock changes yet.</div> : (
        <table>
          <thead><tr><th>Date</th><th>What</th><th>Units</th><th>Note</th></tr></thead>
          <tbody>
            {data.map((m) => (
              <tr key={m._id}><td>{dShort(m.at)}</td><td>{MOVE[m.type] || m.type}</td><td className={m.qty < 0 ? 'bad-t' : 'green-t'}>{m.qty > 0 ? '+' : ''}{m.qty}</td><td className="muted">{m.note}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </Modal>
  );
}

function AddProduct({ onClose }) {
  const [f, setF] = useState({ sku: '', title: '', stock: '', costPrice: '', reorderLevel: '' });
  const { busy, error, run } = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = (e) => {
    e.preventDefault();
    run(async () => {
      await api('/accounts/inventory', { method: 'POST', body: { ...f, stock: Number(f.stock || 0), costPrice: Number(f.costPrice || 0), reorderLevel: Number(f.reorderLevel || 0) } });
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
        <label>Cost price per unit (₹)</label><input type="number" min="0" step="0.01" value={f.costPrice} onChange={set('costPrice')} />
        <label>Warn me when stock is at or below</label><input type="number" min="0" value={f.reorderLevel} onChange={set('reorderLevel')} />
        <ErrorBox error={error} />
        <div className="row" style={{ marginTop: 14 }}><button className="primary" disabled={busy}>Add product</button></div>
      </form>
    </Modal>
  );
}

export default function Inventory() {
  const { data, error } = useLoad('/accounts/inventory');
  const [q, setQ] = useState('');
  const [dlg, setDlg] = useState(null); // { kind: 'stock' | 'history' | 'add', item }
  const imp = useAction();
  const save = useAction();

  const patch = (item, body) => save.run(async () => { await api(`/accounts/inventory/${encodeURIComponent(item.sku)}`, { method: 'PATCH', body }); announce(); });

  if (error) return <ErrorBox error={error} />;
  if (!data) return <div className="muted">Loading…</div>;
  const rows = data.filter((i) => !q || (i.title + ' ' + i.sku).toLowerCase().includes(q.toLowerCase()));
  const units = data.reduce((a, i) => a + Math.max(0, i.stock), 0);
  const value = data.reduce((a, i) => a + i.value, 0);
  const missing = data.filter((i) => !i.costPrice).length;

  return (
    <>
      <div className="row between">
        <div><h2>Inventory</h2><div className="muted">Stock goes down by itself when an order ships. Set the cost price so profit is right.</div></div>
        <div className="row">
          <button onClick={() => imp.run(async () => { await api('/accounts/inventory/import', { method: 'POST', body: {} }); announce(); })} disabled={imp.busy}>{imp.busy ? 'Importing…' : 'Import products from Hub'}</button>
          <button className="primary" onClick={() => setDlg({ kind: 'add' })}>Add product</button>
        </div>
      </div>
      <ErrorBox error={imp.error || save.error} />
      <div className="grid stats">
        <Stat label="Products" value={data.length} icon="products" />
        <Stat label="Units in stock" value={units} icon="bag" />
        <Stat label="Stock value" value={money(value)} icon="rupee" sub="At cost price" />
        <Stat label="No cost price" value={missing} icon="clock" tone={missing ? 'warn' : ''} sub={missing ? 'Profit is overstated for these' : 'All set'} />
      </div>
      <input className="search" placeholder="Search by name or SKU" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="card">
        {rows.length === 0 ? <Empty>No products yet. Press "Import products from Hub".</Empty> : (
          <table>
            <thead><tr><th>Product</th><th>In stock</th><th>Cost price (₹)</th><th>Value</th><th>Warn at</th><th></th></tr></thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.sku}>
                  <td><b>{i.title}</b><div className="muted small mono">{i.sku}</div></td>
                  <td>{i.stock} {i.low && <span className="tag late">Low</span>}</td>
                  <td><CellInput value={i.costPrice} step="0.01" onSave={(v) => patch(i, { costPrice: v })} /></td>
                  <td>{money(i.value)}</td>
                  <td><CellInput value={i.reorderLevel} width={72} onSave={(v) => patch(i, { reorderLevel: v })} /></td>
                  <td>
                    <div className="row" style={{ marginBottom: 0 }}>
                      <button className="mini" onClick={() => setDlg({ kind: 'stock', item: i })}>Change stock</button>
                      <button className="mini" onClick={() => setDlg({ kind: 'history', item: i })}>History</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {dlg?.kind === 'stock' && <StockDialog item={dlg.item} onClose={() => setDlg(null)} />}
      {dlg?.kind === 'history' && <History item={dlg.item} onClose={() => setDlg(null)} />}
      {dlg?.kind === 'add' && <AddProduct onClose={() => setDlg(null)} />}
    </>
  );
}
