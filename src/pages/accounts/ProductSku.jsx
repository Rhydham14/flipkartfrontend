import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import Icon from '../../components/icons.jsx';
import { Empty, ErrorBox, Stat, useAction } from '../../components/ui.jsx';
import { Modal, announce, money, useLoad } from './shared.jsx';

const round = (n) => Math.round((Number(n) || 0) * 100) / 100;

function MapDialog({
  initialFkSku = '',
  initialItems = [{ ogSku: '', qty: '1' }],
  initialNote = '',
  inventory,
  combos = [],
  suggestions,
  onClose,
  onSaved,
}) {
  const [flipkartSku, setFlipkartSku] = useState(initialFkSku);
  const [lines, setLines] = useState(() =>
    initialItems.length
      ? initialItems.map((x) => ({ ogSku: x.ogSku || '', qty: String(x.qty || 1) }))
      : [{ ogSku: '', qty: '1' }]
  );
  const [note, setNote] = useState(initialNote);
  const [saveCombo, setSaveCombo] = useState(false);
  const [comboName, setComboName] = useState('');
  const { busy, error, run } = useAction();

  const invMap = new Map(inventory.map((i) => [i.sku, i]));
  const updateLine = (idx, patch) => setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  const addLine = () => setLines((ls) => [...ls, { ogSku: '', qty: '1' }]);
  const removeLine = (idx) => setLines((ls) => ls.filter((_, i) => i !== idx));

  const applyCombo = (c) => {
    setLines((c.items || []).map((x) => ({ ogSku: x.ogSku, qty: String(x.qty || 1) })));
    if (!note && (c.note || c.name)) setNote(c.note || c.name);
  };

  const totalUnits = lines.reduce((a, l) => a + Math.max(0, Math.trunc(Number(l.qty) || 0)), 0);
  const totalSettlement = round(
    lines.reduce((a, l) => {
      const inv = invMap.get(l.ogSku);
      return a + (inv?.bankSettlement || 0) * Math.max(0, Math.trunc(Number(l.qty) || 0));
    }, 0)
  );
  const totalCost = round(
    lines.reduce((a, l) => {
      const inv = invMap.get(l.ogSku);
      return a + (inv?.costPrice || 0) * Math.max(0, Math.trunc(Number(l.qty) || 0));
    }, 0)
  );

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      const res = await api('/accounts/sku-mappings', {
        method: 'POST',
        body: {
          flipkartSku,
          items: lines.map((l) => ({ ogSku: l.ogSku, qty: Math.max(1, Math.trunc(Number(l.qty) || 1)) })),
          note,
          ...(saveCombo && comboName.trim() ? { saveComboName: comboName.trim() } : {}),
        },
      });
      announce();
      onSaved?.(res);
      onClose();
    });
  };

  return (
    <Modal title={initialFkSku ? `Edit mapping: ${initialFkSku}` : 'Connect Flipkart SKU to OG SKU(s)'} onClose={onClose} wide>
      <form onSubmit={save}>
        <label>Flipkart listing SKU</label>
        <input
          value={flipkartSku}
          onChange={(e) => setFlipkartSku(e.target.value)}
          placeholder="e.g. walll-v1.1 or polti 002"
          list="fk-sku-suggestions"
          required
          autoFocus={!initialFkSku}
        />
        <datalist id="fk-sku-suggestions">
          {suggestions.map((s) => (
            <option key={s.flipkartSku} value={s.flipkartSku}>{s.title || s.flipkartSku}</option>
          ))}
        </datalist>
        <div className="muted small" style={{ marginBottom: 10 }}>
          Connect 1 OG SKU (single or multipack) or add multiple OG SKUs for a combo listing.
        </div>

        {combos.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <label>Use saved combo (1-click fill)</label>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 0 }}>
              {combos.map((c) => (
                <button
                  key={c._id}
                  type="button"
                  className="mini"
                  onClick={() => applyCombo(c)}
                  title={c.summary}
                >
                  {c.name} ({c.totalUnits} units)
                </button>
              ))}
            </div>
          </div>
        )}

        <label>OG SKU(s) & units per Flipkart order</label>
        {lines.map((l, idx) => (
          <div className="row inline" key={idx} style={{ marginBottom: 8 }}>
            <select value={l.ogSku} onChange={(e) => updateLine(idx, { ogSku: e.target.value })} style={{ flex: 2 }} required>
              <option value="">Select OG product…</option>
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
              title="Units of this OG product per 1 Flipkart item"
              placeholder="Qty"
              style={{ width: 90 }}
              required
            />
            {lines.length > 1 && (
              <button type="button" className="icon-btn danger-soft" title="Remove OG SKU" aria-label="Remove OG SKU" onClick={() => removeLine(idx)}>
                <Icon name="trash" size={15} />
              </button>
            )}
          </div>
        ))}
        <button type="button" className="mini" onClick={addLine} style={{ marginBottom: 10 }}>
          <Icon name="plus" size={14} />Add another OG product (combo)
        </button>

        {inventory.length === 0 && (
          <div className="infobox" style={{ marginBottom: 8 }}>
            No products in Inventory yet. <Link to="/accounts/inventory">Add an OG product in Inventory</Link> first.
          </div>
        )}

        <div className="infobox" style={{ marginBottom: 10 }}>
          Per 1 Flipkart unit: <b>{totalUnits} OG unit(s)</b> · Settlement: <b>{money(totalSettlement)}</b> · Cost: <b>{money(totalCost)}</b> · Est. profit: <b>{money(totalSettlement - totalCost)}</b>
        </div>

        <label>Note (optional)</label>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Pack of 3" />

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
          <button className="primary" disabled={busy || !inventory.length}>{busy ? 'Saving…' : 'Save mapping'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function ProductSku() {
  const { data, error } = useLoad('/accounts/sku-mappings');
  const [q, setQ] = useState('');
  const [dlg, setDlg] = useState(null);
  const [quickPick, setQuickPick] = useState({});
  const [quickQty, setQuickQty] = useState({});
  const [notice, setNotice] = useState('');
  const act = useAction();

  if (error) return <ErrorBox error={error} />;
  if (!data) return <div className="muted">Loading…</div>;

  const {
    mappings = [],
    inventory = [],
    combos = [],
    unmappedListings = [],
    unmappedDeliveredCount = 0,
    unmappedDeliveredSkus = [],
  } = data;

  const comboMap = new Map(combos.map((c) => [c._id, c]));

  const filteredMappings = mappings.filter((m) =>
    !q || `${m.flipkartSku} ${m.ogSku} ${m.ogTitle} ${m.listingTitle || ''} ${m.note || ''}`.toLowerCase().includes(q.toLowerCase())
  );

  const seenUnmapped = new Set();
  const pendingSkus = [];
  for (const s of unmappedDeliveredSkus) {
    if (!seenUnmapped.has(s.flipkartSku)) {
      seenUnmapped.add(s.flipkartSku);
      pendingSkus.push({ ...s, hasDeliveredOrders: true });
    }
  }
  for (const l of unmappedListings) {
    if (!seenUnmapped.has(l.flipkartSku)) {
      seenUnmapped.add(l.flipkartSku);
      pendingSkus.push({ ...l, hasDeliveredOrders: false });
    }
  }

  const ogCovered = new Set(
    mappings.flatMap((m) => (m.items || []).map((x) => x.ogSku).filter(Boolean))
  ).size;

  const handleSync = () =>
    act.run(async () => {
      const r = await api('/accounts/sales/sync', { method: 'POST' });
      announce();
      setNotice(
        r.skipped
          ? 'Start Accounts in Overview first before syncing orders.'
          : `Synced: ${r.salesCreated || 0} sale(s) created, ${r.returnsProcessed || 0} return(s) processed.`
      );
    });

  const saveQuick = (flipkartSku) => {
    const val = quickPick[flipkartSku];
    if (!val) return;
    act.run(async () => {
      let body;
      let label;
      if (val.startsWith('combo:')) {
        const c = comboMap.get(val.slice(6));
        if (!c) return;
        body = {
          flipkartSku,
          items: (c.items || []).map((x) => ({ ogSku: x.ogSku, qty: x.qty })),
          note: c.note || c.name,
        };
        label = `${c.name}`;
      } else {
        const qty = Math.max(1, Math.trunc(Number(quickQty[flipkartSku] || 1)));
        body = { flipkartSku, items: [{ ogSku: val, qty }] };
        label = `${val} (×${qty})`;
      }
      const r = await api('/accounts/sku-mappings', { method: 'POST', body });
      announce();
      const created = r.syncResult?.salesCreated || 0;
      setNotice(
        created > 0
          ? `Mapped "${flipkartSku}" → ${label} and moved ${created} delivered order(s) to Sales.`
          : `Mapped "${flipkartSku}" → ${label}.`
      );
    });
  };

  const remove = (m) =>
    confirm(`Remove mapping "${m.flipkartSku}" → "${m.ogTitle}"?`) &&
    act.run(async () => {
      await api(`/accounts/sku-mappings/${m._id}`, { method: 'DELETE' });
      announce();
    });

  const removeCombo = (c) =>
    confirm(`Delete saved combo "${c.name}"? Existing SKU mappings will not be affected.`) &&
    act.run(async () => {
      await api(`/accounts/combos/${c._id}`, { method: 'DELETE' });
      announce();
    });

  return (
    <>
      <div className="row between">
        <div>
          <h2>Product SKU</h2>
          <div className="muted">Connect Flipkart listing SKUs to one or more OG SKUs, and save combos for reuse.</div>
        </div>
        <div className="row">
          <button onClick={handleSync} disabled={act.busy}><Icon name="refresh" size={16} />Sync delivered orders</button>
          <button className="primary" onClick={() => setDlg({})}><Icon name="plus" size={16} />Add SKU mapping</button>
        </div>
      </div>

      {notice && <div className="okbox">{notice}</div>}
      <ErrorBox error={act.error} />

      <div className="grid stats">
        <Stat label="Connected SKUs" value={mappings.length} icon="link" sub={`${ogCovered} OG product(s)`} />
        <Stat label="Saved combos" value={combos.length} icon="products" sub="Reusable presets" />
        <Stat label="Unmapped listings" value={unmappedListings.length} icon="orders" tone={unmappedListings.length ? 'warn' : ''} />
        <Stat
          label="Waiting orders"
          value={unmappedDeliveredCount}
          icon="cart"
          tone={unmappedDeliveredCount ? 'warn' : ''}
          sub={unmappedDeliveredCount ? 'Needs OG SKU in Sales → Unmapped' : 'All delivered orders mapped'}
        />
      </div>

      {combos.length > 0 && (
        <div className="card">
          <div className="row between" style={{ marginBottom: 8 }}>
            <div>
              <h3 style={{ margin: 0 }}>Saved combos ({combos.length})</h3>
              <div className="muted small">Reuse any saved combo in 1 click when connecting a new Flipkart SKU.</div>
            </div>
          </div>
          <table>
            <thead>
              <tr><th>Combo name</th><th>Products & OG units</th><th>Settlement / Cost</th><th></th></tr>
            </thead>
            <tbody>
              {combos.map((c) => (
                <tr key={c._id}>
                  <td>
                    <b>{c.name}</b>
                    <div className="muted small">{c.totalUnits} OG units / order</div>
                  </td>
                  <td>{c.summary}</td>
                  <td>
                    <div>{money(c.totalSettlement)}</div>
                    <div className="muted small">Cost {money(c.totalCost)}</div>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="actions-cell">
                      <button
                        type="button"
                        className="mini"
                        onClick={() => setDlg({ initialItems: c.items, initialNote: c.note || c.name })}
                      >
                        Use for SKU
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger-soft"
                        title="Delete saved combo"
                        aria-label="Delete saved combo"
                        disabled={act.busy}
                        onClick={() => removeCombo(c)}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pendingSkus.length > 0 && (
        <div className="card">
          <div className="row between" style={{ marginBottom: 8 }}>
            <div>
              <h3 style={{ margin: 0 }}>Unmapped Flipkart SKUs ({pendingSkus.length})</h3>
              <div className="muted small">Pick a saved combo or single OG SKU directly, or press + Combo to build a new combo.</div>
            </div>
            {unmappedDeliveredCount > 0 && (
              <Link to="/accounts/sales?tab=unmapped" className="btn mini">View in Sales → Unmapped</Link>
            )}
          </div>
          <table>
            <thead>
              <tr><th>Flipkart SKU</th><th>Product / Info</th><th>Select Saved Combo or OG SKU</th><th></th></tr>
            </thead>
            <tbody>
              {pendingSkus.map((u) => {
                const picked = quickPick[u.flipkartSku] || '';
                const isComboPick = picked.startsWith('combo:');
                return (
                  <tr key={u.flipkartSku}>
                    <td className="mono">
                      <b>{u.flipkartSku}</b>
                      {u.hasDeliveredOrders && <span className="tag warn" style={{ marginLeft: 8 }}>{u.orderCount} delivered</span>}
                    </td>
                    <td>
                      <div>{u.title || '—'}</div>
                      {u.sellingPrice ? <div className="muted small">Flipkart price {money(u.sellingPrice)}</div> : null}
                    </td>
                    <td>
                      <div className="row inline" style={{ margin: 0 }}>
                        <select
                          value={picked}
                          onChange={(e) => setQuickPick({ ...quickPick, [u.flipkartSku]: e.target.value })}
                          style={{ flex: 1 }}
                        >
                          <option value="">Pick combo or OG SKU…</option>
                          {combos.length > 0 && (
                            <optgroup label="Saved combos">
                              {combos.map((c) => (
                                <option key={c._id} value={`combo:${c._id}`}>{c.name} ({c.summary})</option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="Single OG SKU">
                            {inventory.map((i) => (
                              <option key={i.sku} value={i.sku}>{i.title} ({i.sku})</option>
                            ))}
                          </optgroup>
                        </select>
                        {!isComboPick && (
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={quickQty[u.flipkartSku] ?? '1'}
                            onChange={(e) => setQuickQty({ ...quickQty, [u.flipkartSku]: e.target.value })}
                            style={{ width: 68 }}
                            title="Units per order"
                          />
                        )}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="actions-cell">
                        <button
                          className="mini"
                          type="button"
                          onClick={() => setDlg({ initialFkSku: u.flipkartSku })}
                        >
                          + Combo
                        </button>
                        <button
                          className="primary mini"
                          disabled={act.busy || !picked}
                          onClick={() => saveQuick(u.flipkartSku)}
                        >
                          Save
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <input
        className="search"
        placeholder="Search by Flipkart SKU, OG SKU or product name"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Connected SKU mappings ({filteredMappings.length})</h3>
        {filteredMappings.length === 0 ? (
          <Empty>
            {mappings.length === 0
              ? 'No SKU mappings yet. Press "Add SKU mapping" to connect a Flipkart SKU (single or combo) to OG SKU(s).'
              : 'No mappings match your search.'}
          </Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Flipkart SKU</th>
                <th>OG SKU(s) & Units</th>
                <th>Settlement / Cost</th>
                <th>Listing status</th>
                <th>Note</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filteredMappings.map((m) => (
                <tr key={m._id}>
                  <td className="mono">
                    <div><b>{m.flipkartSku}</b></div>
                    {m.isCombo && <span className="pill" style={{ marginTop: 4 }}>Combo · {m.totalUnits} OG units / order</span>}
                  </td>
                  <td>
                    {(m.items || []).map((x) => (
                      <div key={x.ogSku}>
                        <b>{x.ogTitle}</b> ×{x.qty}
                        <span className="muted small mono"> ({x.ogSku} · Stock: {x.ogStock ?? 0})</span>
                      </div>
                    ))}
                  </td>
                  <td>
                    <div>{money(m.ogBankSettlement)}</div>
                    <div className="muted small">Cost {money(m.ogCostPrice)}</div>
                  </td>
                  <td>
                    {m.listingStatus
                      ? <span className="pill">{m.listingStatus}</span>
                      : <span className="muted small">Pre-added (not listed yet)</span>}
                  </td>
                  <td className="muted small">{m.note || '—'}</td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="actions-cell">
                      <button
                        type="button"
                        className="icon-btn"
                        title="Edit mapping"
                        aria-label="Edit mapping"
                        onClick={() => setDlg({ initialFkSku: m.flipkartSku, initialItems: m.items, initialNote: m.note || '' })}
                      >
                        <Icon name="edit" size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger-soft"
                        title="Remove mapping"
                        aria-label="Remove mapping"
                        disabled={act.busy}
                        onClick={() => remove(m)}
                      >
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

      {dlg && (
        <MapDialog
          {...dlg}
          inventory={inventory}
          combos={combos}
          suggestions={pendingSkus}
          onClose={() => setDlg(null)}
          onSaved={(r) => {
            const created = r?.syncResult?.salesCreated || 0;
            const comboMsg = r?.savedCombo ? ` Saved combo "${r.savedCombo.name}".` : '';
            if (created > 0 || comboMsg) {
              setNotice(
                `${created > 0 ? `Mapping saved and ${created} delivered order(s) moved to Sales.` : 'Mapping saved.'}${comboMsg}`
              );
            }
          }}
        />
      )}
    </>
  );
}
