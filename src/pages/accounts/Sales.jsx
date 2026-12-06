import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
  const profit = Math.round((totalAmount - totalCost - feeNum) * 100) / 100;

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      for (const l of lines) {
        if (l.price === '' || Number(l.price) < 0 || !Number.isFinite(Number(l.price))) {
          throw new Error('Bank settlement (₹) is mandatory for every product.');
        }
      }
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
            price: Number(l.price),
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

        <label style={{ marginTop: 8 }}>Products sold &amp; Bank settlement (₹) *</label>
        <div className="muted small" style={{ marginBottom: 6 }}>
          Pre-filled if a default settlement is saved; enter the actual bank settlement if different.
        </div>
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
            <input type="number" min="0" step="0.01" placeholder="Bank settlement ₹ *" value={l.price} onChange={(e) => updateLine(idx, { price: e.target.value })} style={{ width: 160 }} required />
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
          Add net settlement ({money(Math.max(0, totalAmount - feeNum))}) to Bank balance
        </label>

        <div className="infobox" style={{ marginTop: 10 }}>
          Bank settlement: <b>{money(totalAmount)}</b> · Purchase cost: <b>{money(totalCost)}</b> · Profit:{' '}
          <b className={profit < 0 ? 'bad-t' : 'green-t'}>{money(profit)}</b>
        </div>

        <ErrorBox error={error} />
        <div className="row" style={{ marginTop: 14 }}>
          <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save sale'}</button>
        </div>
      </form>
    </Modal>
  );
}

function EditSettlementDialog({ sale, onClose, onSaved }) {
  const [val, setVal] = useState(sale.amount !== undefined && sale.amount !== null ? String(sale.amount) : '');
  const [saveDefault, setSaveDefault] = useState(false);
  const { busy, error, run } = useAction();

  const fkSkus = [...new Set((sale.items || []).map((i) => String(i.flipkartSku || '').split(',')[0].trim()).filter(Boolean))];
  const canSaveDefault = sale.source === 'auto_flipkart' && fkSkus.length === 1 && !String(sale.items?.[0]?.flipkartSku || '').includes(',');

  const num = val === '' ? NaN : Number(val);
  const cost = sale.cost || 0;
  const fee = sale.fee || 0;
  const profit = Number.isFinite(num) ? Math.round((num - cost - fee) * 100) / 100 : 0;
  const isSame = Number.isFinite(num) && Math.round(num * 100) === Math.round((sale.amount || 0) * 100);

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      if (val === '' || !Number.isFinite(num) || num < 0) {
        throw new Error('Bank settlement (₹) is mandatory.');
      }
      await api(`/accounts/sales/${sale._id}/settlement`, {
        method: 'PATCH',
        body: { bankSettlement: num, saveDefault },
      });
      announce();
      onSaved?.(`Updated bank settlement for ${sale.orderId || sale.shipmentId} to ${money(num)}.`);
      onClose();
    });
  };

  return (
    <Modal title={`Bank settlement: ${sale.orderId || sale.shipmentId}`} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="muted small" style={{ marginBottom: 10 }}>
          {(sale.items || []).map((i) => `${i.title || i.sku} ×${i.quantity}`).join(', ')} · {dShort(sale.shippedAt)}
        </div>
        <div className="infobox" style={{ marginBottom: 10 }}>
          Expected / current bank settlement: <b>{money(sale.amount)}</b> · Purchase cost: <b>{money(cost)}</b>
          {fee > 0 ? <> · Fees: <b>{money(fee)}</b></> : null}
        </div>
        <label>Actual bank settlement (₹) *</label>
        <input
          type="number"
          min="0"
          step="0.01"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          placeholder="Enter bank settlement ₹"
          required
          autoFocus
        />
        <div className="muted small" style={{ marginTop: 4 }}>
          If same as {money(sale.amount)}, just confirm without changing. If Flipkart changed your settlement, enter the new amount — Bank balance and Profit adjust automatically.
        </div>
        {Number.isFinite(num) && (
          <div className="infobox" style={{ marginTop: 10 }}>
            Dynamic profit (Settlement − Purchase cost{fee > 0 ? ' − Fees' : ''}):{' '}
            <b className={profit < 0 ? 'bad-t' : 'green-t'}>{money(profit)}</b>
          </div>
        )}
        {canSaveDefault && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
            <input type="checkbox" checked={saveDefault} onChange={(e) => setSaveDefault(e.target.checked)} />
            Also save as default settlement for future orders of <span className="mono">{fkSkus[0]}</span>
          </label>
        )}
        <ErrorBox error={error} />
        <div className="row" style={{ marginTop: 14 }}>
          <button className="primary" disabled={busy}>
            <Icon name="check" size={16} />
            {busy ? 'Saving…' : isSame && sale.settlementStatus === 'pending' ? `Same — Confirm ${money(num)}` : 'Save bank settlement'}
          </button>
          <button type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

function PendingSettlementsDialog({ sales, onSaved }) {
  const [vals, setVals] = useState(() =>
    Object.fromEntries(sales.map((s) => [s._id, s.amount !== undefined && s.amount !== null ? String(s.amount) : '']))
  );
  const [saveDefault, setSaveDefault] = useState(false);
  const { busy, error, run } = useAction();

  useEffect(() => {
    setVals((prev) => {
      const next = { ...prev };
      for (const s of sales) {
        if (next[s._id] === undefined) {
          next[s._id] = s.amount !== undefined && s.amount !== null ? String(s.amount) : '';
        }
      }
      return next;
    });
  }, [sales]);

  const confirmOne = (s) =>
    run(async () => {
      const raw = vals[s._id] ?? '';
      const num = raw === '' ? NaN : Number(raw);
      if (raw === '' || !Number.isFinite(num) || num < 0) {
        throw new Error(`Enter a valid bank settlement for order ${s.orderId || s.shipmentId}.`);
      }
      await api(`/accounts/sales/${s._id}/settlement`, {
        method: 'PATCH',
        body: { bankSettlement: num, saveDefault },
      });
      announce();
      onSaved?.(`Confirmed bank settlement (${money(num)}) for ${s.orderId || s.shipmentId}.`);
    });

  const confirmAll = (e) => {
    e.preventDefault();
    run(async () => {
      const items = sales.map((s) => {
        const raw = vals[s._id];
        const num = raw === '' ? NaN : Number(raw);
        if (raw === '' || !Number.isFinite(num) || num < 0) {
          throw new Error(`Enter a valid bank settlement for order ${s.orderId || s.shipmentId}.`);
        }
        return { id: s._id, bankSettlement: num };
      });
      await api('/accounts/sales/confirm-settlements', {
        method: 'POST',
        body: { items, saveDefault },
      });
      announce();
      onSaved?.(`Confirmed bank settlement for ${items.length} sale(s).`);
    });
  };

  return (
    <Modal title={`Bank settlement required (${sales.length} sale${sales.length === 1 ? '' : 's'})`} wide>
      <form onSubmit={confirmAll}>
        <div className="infobox" style={{ marginBottom: 12 }}>
          Verify the <b>Bank settlement (₹) *</b> for each newly delivered Flipkart sale. If it matches what is shown, no need to type — just click <b>Confirm</b> or <b>Confirm all</b>. If Flipkart settled a different amount, edit that row to adjust your Bank balance and Profit.
        </div>
        <div style={{ display: 'grid', gap: 10, maxHeight: '55vh', overflowY: 'auto' }}>
          {sales.map((s) => {
            const raw = vals[s._id] ?? '';
            const num = raw === '' ? NaN : Number(raw);
            const profit = Number.isFinite(num) ? Math.round((num - (s.cost || 0) - (s.fee || 0)) * 100) / 100 : 0;
            return (
              <div key={s._id} className="card" style={{ margin: 0, padding: 12 }}>
                <div className="row between" style={{ marginBottom: 6 }}>
                  <div>
                    <b className="mono">{s.orderId}</b> <span className="muted small">· {dShort(s.shippedAt)}</span>
                    <div className="muted small">
                      {(s.items || []).map((i) => `${i.title || i.sku} ×${i.quantity}`).join(', ')}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="muted small">Cost: <b>{money(s.cost)}</b></div>
                    <div className={profit < 0 ? 'bad-t small' : 'green-t small'}>
                      Profit: <b>{Number.isFinite(num) ? money(profit) : '—'}</b>
                    </div>
                  </div>
                </div>
                <label className="small">Bank settlement (₹) *</label>
                <div className="row inline" style={{ marginBottom: 0 }}>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={raw}
                    onChange={(e) => setVals((prev) => ({ ...prev, [s._id]: e.target.value }))}
                    style={{ flex: 1 }}
                    required
                  />
                  <button type="button" className="mini" disabled={busy} onClick={() => confirmOne(s)}>
                    <Icon name="check" size={14} />Confirm
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <input type="checkbox" checked={saveDefault} onChange={(e) => setSaveDefault(e.target.checked)} />
          Save updated settlement(s) as default for future orders of the same SKU
        </label>
        <ErrorBox error={error} />
        <div className="row" style={{ marginTop: 14 }}>
          <button className="primary" disabled={busy}>
            <Icon name="check" size={16} />{busy ? 'Saving…' : `Confirm all (${sales.length})`}
          </button>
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

function MapUnmappedComboDialog({ item, inventory, combos = [], onClose, onSaved }) {
  const [lines, setLines] = useState([{ ogSku: '', qty: '1' }]);
  const [note, setNote] = useState('');
  const [saveCombo, setSaveCombo] = useState(false);
  const [comboName, setComboName] = useState('');
  const { busy, error, run } = useAction();

  const updateLine = (idx, patch) => setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  const addLine = () => setLines((ls) => [...ls, { ogSku: '', qty: '1' }]);
  const removeLine = (idx) => setLines((ls) => ls.filter((_, i) => i !== idx));

  const applyCombo = (c) => {
    setLines((c.items || []).map((x) => ({ ogSku: x.ogSku, qty: String(x.qty || 1) })));
    if (!note && (c.note || c.name)) setNote(c.note || c.name);
  };

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      const res = await api('/accounts/sku-mappings', {
        method: 'POST',
        body: {
          flipkartSku: item.flipkartSku,
          items: lines.map((l) => ({ ogSku: l.ogSku, qty: Math.max(1, Math.trunc(Number(l.qty) || 1)) })),
          note,
          ...(saveCombo && comboName.trim() ? { saveComboName: comboName.trim() } : {}),
        },
      });
      announce();
      onSaved(res);
      onClose();
    });
  };

  return (
    <Modal title={`Map "${item.flipkartSku}" to OG SKU(s)`} onClose={onClose} wide>
      <form onSubmit={save}>
        <div className="infobox" style={{ marginBottom: 10 }}>
          {item.orderCount} delivered order(s) ({item.units} unit(s)) waiting. Pick a saved combo or add 1 or more OG SKUs.
        </div>
        {combos.length > 0 && (
          <div style={{ marginBottom: 10 }}>
            <label>Use saved combo (1-click fill)</label>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 0 }}>
              {combos.map((c) => (
                <button key={c._id} type="button" className="mini" onClick={() => applyCombo(c)} title={c.summary}>
                  {c.name} ({c.totalUnits} units)
                </button>
              ))}
            </div>
          </div>
        )}
        {lines.map((l, idx) => (
          <div className="row inline" key={idx} style={{ marginBottom: 8 }}>
            <select value={l.ogSku} onChange={(e) => updateLine(idx, { ogSku: e.target.value })} style={{ flex: 2 }} required>
              <option value="">Select OG SKU…</option>
              {inventory.map((i) => (
                <option key={i.sku} value={i.sku}>{i.title} ({i.sku}) · {i.stock} left</option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              step="1"
              value={l.qty}
              onChange={(e) => updateLine(idx, { qty: e.target.value })}
              style={{ width: 90 }}
              title="Units per order"
              required
            />
            {lines.length > 1 && (
              <button type="button" className="icon-btn danger-soft" title="Remove item" aria-label="Remove item" onClick={() => removeLine(idx)}>
                <Icon name="trash" size={15} />
              </button>
            )}
          </div>
        ))}
        <button type="button" className="mini" onClick={addLine} style={{ marginBottom: 10 }}>
          <Icon name="plus" size={14} />Add another OG product (combo)
        </button>
        <label>Note (optional)</label>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Combo pack" />
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <input
            type="checkbox"
            checked={saveCombo}
            onChange={(e) => {
              const checked = e.target.checked;
              setSaveCombo(checked);
              if (checked && !comboName) setComboName(note || '');
            }}
          />
          Save this combo preset for future SKUs
        </label>
        {saveCombo && (
          <input
            value={comboName}
            onChange={(e) => setComboName(e.target.value)}
            placeholder="Combo name (e.g. Chakada Pack of 3)"
            required={saveCombo}
            style={{ marginTop: 6 }}
          />
        )}
        <ErrorBox error={error} />
        <div className="row" style={{ marginTop: 14 }}>
          <button className="primary" disabled={busy || !inventory.length}>{busy ? 'Saving…' : 'Save & move to Sales'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Sales() {
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') === 'unmapped' ? 'unmapped' : 'sales';
  const setTab = (next) => setSp(next === 'unmapped' ? { tab: 'unmapped' } : {});

  const [days, setDays] = useState('30');
  const { data, error } = useLoad(`/accounts/sales?${rangeQuery(days)}`);
  const unmappedLoad = useLoad('/accounts/sales/unmapped');
  const [dlg, setDlg] = useState(null); // { kind: 'add' | 'return' | 'combo' | 'settlement', sale | item }
  const [pickOg, setPickOg] = useState({});
  const [pickQty, setPickQty] = useState({});
  const [notice, setNotice] = useState('');
  const del = useAction();
  const syncAct = useAction();

  const pendingList = data?.pendingSettlements || [];

  const remove = (s) => confirm(`Delete sale "${s.orderId || s.shipmentId}"? Its stock and bank entries will be reversed.`) && del.run(async () => {
    await api(`/accounts/sales/${s._id}`, { method: 'DELETE' });
    announce();
  });

  const syncNow = () => syncAct.run(async () => {
    const r = await api('/accounts/sales/sync', { method: 'POST' });
    announce();
    setNotice(
      r.skipped
        ? 'Start Accounts in Overview first before syncing Flipkart orders.'
        : `Synced: ${r.salesCreated || 0} delivered sale(s) added, ${r.returnsProcessed || 0} return(s) processed.`
    );
  });

  const saveUnmappedSku = (flipkartSku) => {
    const val = pickOg[flipkartSku];
    if (!val) return;
    syncAct.run(async () => {
      let body;
      let label;
      if (val.startsWith('combo:')) {
        const c = (unmapped.combos || []).find((x) => x._id === val.slice(6));
        if (!c) return;
        body = {
          flipkartSku,
          items: (c.items || []).map((x) => ({ ogSku: x.ogSku, qty: x.qty })),
          note: c.note || c.name,
        };
        label = c.name;
      } else {
        const qty = Math.max(1, Math.trunc(Number(pickQty[flipkartSku] || 1)));
        body = { flipkartSku, items: [{ ogSku: val, qty }] };
        label = `${val} (×${qty})`;
      }
      const r = await api('/accounts/sku-mappings', { method: 'POST', body });
      announce();
      const created = r.syncResult?.salesCreated || 0;
      setNotice(`Mapped "${flipkartSku}" → ${label} and moved ${created} order(s) to Sales.`);
    });
  };

  if (error) return <ErrorBox error={error} />;
  if (!data) return <div className="muted">Loading…</div>;
  const t = data.totals;
  const unmapped = unmappedLoad.data || { orders: [], unmappedSkus: [], inventory: [], combos: [] };
  const unmappedCount = unmappedLoad.data ? unmapped.orders.length : (data.unmappedCount || 0);

  return (
    <>
      <div className="row between">
        <div><h2>Sales</h2><div className="muted">Automated Flipkart delivered sales & returns (by delivered date) plus manual sales.</div></div>
        <div className="row">
          <RangeSelect value={days} onChange={setDays} />
          <button onClick={syncNow} disabled={syncAct.busy}><Icon name="refresh" size={16} />{syncAct.busy ? 'Syncing…' : 'Sync Flipkart'}</button>
          <button className="primary" onClick={() => setDlg({ kind: 'add' })}><Icon name="plus" size={16} />Record sale</button>
        </div>
      </div>

      <div className="row tabs">
        <button className={tab === 'sales' ? 'primary' : ''} onClick={() => setTab('sales')}>Sales</button>
        <button className={tab === 'unmapped' ? 'primary' : ''} onClick={() => setTab('unmapped')}>
          Unmapped{unmappedCount > 0 ? ` (${unmappedCount})` : ''}
        </button>
      </div>

      {notice && <div className="okbox">{notice}</div>}
      {tab === 'sales' && pendingList.length > 0 && (
        <div className="infobox" style={{ marginBottom: 12 }}>
          <b>{pendingList.length}</b> delivered Flipkart sale{pendingList.length === 1 ? '' : 's'} waiting for bank settlement confirmation.
        </div>
      )}
      <ErrorBox error={del.error || syncAct.error || unmappedLoad.error} />

      {tab === 'sales' ? (
        <>
          <div className="grid stats">
            <Stat label="Sales count" value={t.orders} icon="orders" sub={`${t.units ?? 0} OG unit(s)`} />
            <Stat label="Bank settlements" value={money(t.revenue)} icon="cart" />
            <Stat label="Purchase cost" value={money(t.cost)} icon="products" />
            <Stat label="Fees & charges" value={money(t.fees)} icon="receipt" />
            <Stat label="Profit" value={money(t.profit)} icon="rupee" tone={t.profit < 0 ? 'bad' : ''} sub="Settlement − cost − fees" />
          </div>
          <div className="card">
            {data.rows.length === 0 ? <Empty>No sales in this period. Press "Sync Flipkart" or "Record sale" to add one.</Empty> : (
              <table>
                <thead><tr><th>Date</th><th>Order ID</th><th>Items (OG SKU)</th><th>Bank settlement</th><th>Cost</th><th>Fees</th><th>Profit</th><th></th></tr></thead>
                <tbody>
                  {data.rows.map((s) => (
                    <tr key={s._id || s.shipmentId} style={s.voided ? { opacity: 0.6 } : undefined}>
                      <td>{dShort(s.shippedAt)}</td>
                      <td className="mono">
                        <div>{s.orderId}</div>
                        <span className="muted small">{s.source === 'auto_flipkart' ? 'Flipkart' : 'Manual'}</span>
                      </td>
                      <td>
                        {(s.items || []).map((i, idx) => (
                          <div key={idx}>
                            {i.title || i.sku} ×{i.quantity}
                            {i.flipkartSku && (i.flipkartSku !== i.sku || (i.comboQty && i.comboQty > 1)) && (
                              <span className="muted small mono">
                                {' '}(FK: {i.flipkartSku}{i.comboQty > 1 ? ` · ${i.orderQty || 1}×${i.comboQty}` : ''})
                              </span>
                            )}
                          </div>
                        ))}
                      </td>
                      <td>
                        <div><b>{money(s.amount)}</b></div>
                        <div className="row" style={{ gap: 6, marginTop: 2, marginBottom: 0 }}>
                          {s.settlementStatus === 'pending' ? (
                            <span className="tag soon">Pending</span>
                          ) : s.settlementStatus === 'adjusted' ? (
                            <span className="tag info">Adjusted</span>
                          ) : (
                            <span className="tag good">Confirmed</span>
                          )}
                          {!s.voided && (
                            <button
                              type="button"
                              className="mini"
                              onClick={() => setDlg({ kind: 'settlement', sale: s })}
                            >
                              {s.settlementStatus === 'pending' ? 'Confirm / Edit' : 'Edit'}
                            </button>
                          )}
                        </div>
                      </td>
                      <td>{money(s.cost)}</td>
                      <td>{money(s.fee)}</td>
                      <td className={s.profit < 0 ? 'bad-t' : 'green-t'}>{s.voided ? <span className="tag late">Returned</span> : money(s.profit)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="actions-cell">
                          {!s.voided && (
                            <button type="button" className="icon-btn ghost" title="Edit bank settlement" aria-label="Edit bank settlement" onClick={() => setDlg({ kind: 'settlement', sale: s })}>
                              <Icon name="edit" size={16} />
                            </button>
                          )}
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
        </>
      ) : (
        <>
          <div className="card">
            <div className="row between" style={{ marginBottom: 8 }}>
              <div>
                <h3 style={{ margin: 0 }}>Unmapped Flipkart SKUs</h3>
                <div className="muted small">Select the OG SKU for each unmapped Flipkart SKU. Saving adds the mapping to Product SKU and moves these delivered orders into Sales.</div>
              </div>
              <Link to="/accounts/product-sku" className="btn mini">Open Product SKU</Link>
            </div>
            {unmapped.unmappedSkus.length === 0 ? (
              <Empty>No unmapped delivered orders. All delivered Flipkart SKUs are mapped to OG SKUs.</Empty>
            ) : (
              <table>
                <thead><tr><th>Flipkart SKU</th><th>Product</th><th>Waiting orders</th><th>Select Saved Combo or OG SKU</th><th></th></tr></thead>
                <tbody>
                  {unmapped.unmappedSkus.map((u) => {
                    const picked = pickOg[u.flipkartSku] || '';
                    const isComboPick = picked.startsWith('combo:');
                    return (
                      <tr key={u.flipkartSku}>
                        <td className="mono"><b>{u.flipkartSku}</b></td>
                        <td>{u.title || '—'}</td>
                        <td>
                          <div>{u.orderCount} order(s) · {u.units} unit(s)</div>
                          {u.sampleOrderIds?.length > 0 && (
                            <div className="muted small mono">{u.sampleOrderIds.join(', ')}</div>
                          )}
                        </td>
                        <td>
                          <div className="row inline" style={{ margin: 0 }}>
                            <select
                              value={picked}
                              onChange={(e) => setPickOg({ ...pickOg, [u.flipkartSku]: e.target.value })}
                              style={{ flex: 1 }}
                            >
                              <option value="">Select combo or OG SKU…</option>
                              {(unmapped.combos || []).length > 0 && (
                                <optgroup label="Saved combos">
                                  {(unmapped.combos || []).map((c) => (
                                    <option key={c._id} value={`combo:${c._id}`}>{c.name} ({c.summary})</option>
                                  ))}
                                </optgroup>
                              )}
                              <optgroup label="Single OG SKU">
                                {(unmapped.inventory || []).map((i) => (
                                  <option key={i.sku} value={i.sku}>{i.title} ({i.sku})</option>
                                ))}
                              </optgroup>
                            </select>
                            {!isComboPick && (
                              <input
                                type="number"
                                min="1"
                                step="1"
                                value={pickQty[u.flipkartSku] ?? '1'}
                                onChange={(e) => setPickQty({ ...pickQty, [u.flipkartSku]: e.target.value })}
                                style={{ width: 68 }}
                                title="Units per order"
                              />
                            )}
                          </div>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div className="actions-cell">
                            <button
                              type="button"
                              className="mini"
                              onClick={() => setDlg({ kind: 'combo', item: u })}
                            >
                              + Combo
                            </button>
                            <button
                              className="primary mini"
                              disabled={syncAct.busy || !picked}
                              onClick={() => saveUnmappedSku(u.flipkartSku)}
                            >
                              Save & move to Sales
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

          {unmapped.orders.length > 0 && (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Delivered orders waiting for mapping ({unmapped.orders.length})</h3>
              <table>
                <thead><tr><th>Delivered date</th><th>Order ID</th><th>Items (Flipkart SKU)</th><th>Missing SKU(s)</th></tr></thead>
                <tbody>
                  {unmapped.orders.map((o) => (
                    <tr key={o.shipmentId}>
                      <td>{dShort(o.deliveredAt)}</td>
                      <td className="mono">{o.orderId}</td>
                      <td>{(o.items || []).map((i) => `${i.title || i.flipkartSku} (${i.flipkartSku}) ×${i.quantity}`).join(', ')}</td>
                      <td className="mono"><span className="tag warn">{(o.missingSkus || []).join(', ')}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      {tab === 'sales' && pendingList.length > 0 && !dlg && (
        <PendingSettlementsDialog
          sales={pendingList}
          onSaved={(msg) => setNotice(msg)}
        />
      )}
      {dlg?.kind === 'add' && <AddSaleDialog onClose={() => setDlg(null)} />}
      {dlg?.kind === 'settlement' && (
        <EditSettlementDialog
          sale={dlg.sale}
          onClose={() => setDlg(null)}
          onSaved={(msg) => setNotice(msg)}
        />
      )}
      {dlg?.kind === 'return' && <ReturnDialog sale={dlg.sale} onClose={() => setDlg(null)} />}
      {dlg?.kind === 'combo' && (
        <MapUnmappedComboDialog
          item={dlg.item}
          inventory={unmapped.inventory || []}
          combos={unmapped.combos || []}
          onClose={() => setDlg(null)}
          onSaved={(r) => {
            const created = r?.syncResult?.salesCreated || 0;
            const comboMsg = r?.savedCombo ? ` Saved combo "${r.savedCombo.name}".` : '';
            setNotice(`Mapped "${dlg.item.flipkartSku}" and moved ${created} order(s) to Sales.${comboMsg}`);
          }}
        />
      )}
    </>
  );
}
