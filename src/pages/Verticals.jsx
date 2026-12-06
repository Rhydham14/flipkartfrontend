import { Fragment, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, dt, inr } from '../api';
import { Empty, ErrorBox, Thumb, useAction } from '../components/ui.jsx';
import Icon from '../components/icons.jsx';
import { C, axis, grid, short, tip } from './dash/shared.jsx';

const COLORS = [C.blue, C.green, C.violet, C.amber, C.pink, C.red];

export default function Verticals({ refreshKey }) {
  const [period, setPeriod] = useState('all');
  const [sort, setSort] = useState('orders');
  const [mode, setMode] = useState('vertical'); // vertical | category
  const [data, setData] = useState(null);
  const [expanded, setExpanded] = useState({});
  const load = useAction();
  const act = useAction();

  const reload = useCallback(
    () => load.run(async () => setData(await api(`/verticals?days=${period}&sort=${sort}`))),
    [period, sort]
  );

  useEffect(() => {
    reload();
  }, [reload, refreshKey]);

  const running = !!data?.job?.running;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      api(`/verticals?days=${period}&sort=${sort}`)
        .then(setData)
        .catch(() => {});
    }, 1500);
    return () => clearInterval(t);
  }, [running, period, sort]);

  const triggerRefresh = (force) =>
    act.run(async () => {
      const job = await api('/verticals/refresh', { method: 'POST', body: { force } });
      setData((prev) => (prev ? { ...prev, job } : prev));
    });

  const rows = mode === 'category' ? data?.categories || [] : data?.verticals || [];
  const s = data?.summary || {};
  const j = data?.job || {};
  const chartData = rows
    .filter((r) => r.name !== 'Not fetched yet')
    .slice(0, 8)
    .map((r) => ({
      name: r.name.length > 20 ? r.name.slice(0, 19) + '…' : r.name,
      fullName: r.name,
      orders: r.orders,
      revenue: r.revenue,
      ordersPerListing: r.ordersPerListing,
    }));

  const toggle = (key) => setExpanded((e) => ({ ...e, [key]: !e[key] }));

  return (
    <>
      <div className="row between dash-top">
        <div>
          <h2>Verticals &amp; Categories</h2>
          <p className="muted">
            Flipkart category paths and verticals fetched from your listings, matched with orders so you can pick the best-performing vertical for new listings.
          </p>
        </div>
        <div className="row">
          <select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Time period">
            {[7, 30, 60, 90, 180, 365].map((n) => (
              <option key={n} value={n}>Last {n} days</option>
            ))}
            <option value="all">All time</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort verticals">
            <option value="orders">Rank: Total orders</option>
            <option value="ordersPerListing">Rank: Orders / listing</option>
            <option value="revenue">Rank: Revenue (₹)</option>
            <option value="units">Rank: Units sold</option>
            <option value="listings">Rank: Listings count</option>
          </select>
          {s.pendingListings > 0 && (
            <button className="primary" disabled={running || act.busy} onClick={() => triggerRefresh(false)}>
              <Icon name="refresh" size={16} /> {running ? 'Fetching…' : `Fetch missing (${s.pendingListings})`}
            </button>
          )}
          <button disabled={running || act.busy} onClick={() => triggerRefresh(true)}>
            <Icon name="refresh" size={16} /> {running ? 'Refreshing…' : 'Refresh all verticals'}
          </button>
        </div>
      </div>

      <ErrorBox error={load.error || act.error} />

      {j.running && (
        <div className="card">
          <b>Fetching Flipkart verticals &amp; categories ({j.done} of {j.total})…</b>
          <div className="bar" style={{ margin: '8px 0' }}>
            <div style={{ width: `${j.total ? (j.done / j.total) * 100 : 0}%` }} />
          </div>
          <div className="muted small">{j.current}</div>
        </div>
      )}

      {!j.running && j.finishedAt && (
        <div className={j.errors?.length ? 'errbox' : 'okbox'}>
          Updated {j.updated} listing{j.updated === 1 ? '' : 's'} at {dt(j.finishedAt)}.
          {j.errors?.length > 0 && ` ${j.errors.length} could not be fetched.`}
        </div>
      )}

      {data && (
        <>
          <div className="dgrid three">
            <div className="card">
              <div className="muted small">Best vertical by orders</div>
              <h3 style={{ margin: '4px 0' }}>{s.bestByOrders?.name || 'No orders yet'}</h3>
              {s.bestByOrders ? (
                <>
                  <div className="muted small">{s.bestByOrders.primaryCategoryPath || '—'}</div>
                  <div className="mini-stats" style={{ marginTop: 10 }}>
                    <span><b>{s.bestByOrders.orders}</b> orders</span>
                    <span><b>{s.bestByOrders.units}</b> units</span>
                    <span><b>{inr(s.bestByOrders.revenue)}</b></span>
                  </div>
                </>
              ) : (
                <div className="muted small">Fetch verticals and sync orders to rank winners.</div>
              )}
            </div>

            <div className="card">
              <div className="muted small">Highest efficiency (orders / listing)</div>
              <h3 style={{ margin: '4px 0' }}>{s.bestByOrdersPerListing?.name || 'No orders yet'}</h3>
              {s.bestByOrdersPerListing ? (
                <>
                  <div className="muted small">{s.bestByOrdersPerListing.primaryCategoryPath || '—'}</div>
                  <div className="mini-stats" style={{ marginTop: 10 }}>
                    <span><b>{s.bestByOrdersPerListing.ordersPerListing}</b> orders / listing</span>
                    <span><b>{s.bestByOrdersPerListing.activeListingsCount}</b> active listings</span>
                  </div>
                </>
              ) : (
                <div className="muted small">Compares verticals fairly regardless of listing count.</div>
              )}
            </div>

            <div className="card">
              <div className="muted small">Catalogue coverage</div>
              <h3 style={{ margin: '4px 0' }}>{s.fetchedListings || 0} / {s.totalListings || 0} listings mapped</h3>
              <div className="muted small">
                Across {s.totalVerticals || 0} vertical{s.totalVerticals === 1 ? '' : 's'} and {s.totalCategories || 0} category path{s.totalCategories === 1 ? '' : 's'}.
              </div>
              <div className="mini-stats" style={{ marginTop: 10 }}>
                <span><b>{s.totalOrders || 0}</b> total orders</span>
                <span><b>{inr(s.totalRevenue || 0)}</b> revenue</span>
              </div>
            </div>
          </div>

          {chartData.length > 0 && (
            <div className="card">
              <div className="dcard-head">
                <div>
                  <h3>Orders by {mode === 'category' ? 'category path' : 'vertical'}</h3>
                  <div className="muted small">{period === 'all' ? 'All time' : `Last ${period} days`}</div>
                </div>
                <div className="seg" role="tablist" aria-label="Grouping">
                  <button role="tab" aria-selected={mode === 'vertical'} className={mode === 'vertical' ? 'on' : ''} onClick={() => setMode('vertical')}>By Vertical</button>
                  <button role="tab" aria-selected={mode === 'category'} className={mode === 'category' ? 'on' : ''} onClick={() => setMode('category')}>By Category Path</button>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 10 }}>
                  {grid}
                  <XAxis dataKey="name" {...axis} />
                  <YAxis allowDecimals={false} {...axis} width={34} tickFormatter={short} />
                  <Tooltip
                    {...tip}
                    formatter={(val, name) => (name === 'Revenue' ? inr(val) : val)}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ''}
                  />
                  <Bar dataKey="orders" name="Orders" radius={[8, 8, 0, 0]} maxBarSize={44}>
                    {chartData.map((entry, idx) => (
                      <Cell key={entry.fullName + idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {!chartData.length && (
            <div className="row" style={{ marginBottom: 12 }}>
              <div className="seg" role="tablist" aria-label="Grouping">
                <button role="tab" aria-selected={mode === 'vertical'} className={mode === 'vertical' ? 'on' : ''} onClick={() => setMode('vertical')}>By Vertical</button>
                <button role="tab" aria-selected={mode === 'category'} className={mode === 'category' ? 'on' : ''} onClick={() => setMode('category')}>By Category Path</button>
              </div>
            </div>
          )}

          <div className="card">
            <table>
              <thead>
                <tr>
                  <th>{mode === 'category' ? 'Category & Sub-category Path' : 'Vertical & Category Path'}</th>
                  <th>Listings</th>
                  <th>Orders</th>
                  <th>Orders / Listing</th>
                  <th>Units</th>
                  <th>Revenue</th>
                  <th>Share</th>
                  <th>Cancel / Return</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((v, idx) => {
                  const isOpen = !!expanded[v.key];
                  const sharePct = Math.round((v.orderShare || 0) * 100);
                  const col = COLORS[idx % COLORS.length];
                  return (
                    <Fragment key={v.key}>
                      <tr>
                        <td>
                          <div>
                            <b>{v.name}</b>
                            {idx === 0 && v.orders > 0 && v.name !== 'Not fetched yet' && (
                              <span className="tag good" style={{ marginLeft: 8 }}>Top</span>
                            )}
                          </div>
                          {mode === 'vertical' && v.primaryCategoryPath && (
                            <div className="muted small">{v.primaryCategoryPath}</div>
                          )}
                          {(v.verticalSlug || v.verticalRaw) && mode === 'vertical' && (
                            <div className="muted small mono">
                              {[v.verticalRaw, v.verticalSlug].filter(Boolean).join(' · ')}
                            </div>
                          )}
                          {mode === 'category' && v.subCategories?.length > 0 && (
                            <div className="muted small">{v.subCategories.join(', ')}</div>
                          )}
                        </td>
                        <td>
                          <b>{v.activeListingsCount}</b> active
                          <div className="muted small">{v.listingsCount} total · {v.totalStock} stock</div>
                        </td>
                        <td><b>{v.orders}</b></td>
                        <td><b>{v.ordersPerListing}</b></td>
                        <td>{v.units}</td>
                        <td>
                          <b>{inr(v.revenue)}</b>
                          <div className="muted small">{inr(v.revenuePerListing)} / listing</div>
                        </td>
                        <td>
                          <div className="tp-bar" style={{ width: 70, marginBottom: 4 }}>
                            <i style={{ width: `${Math.max(sharePct, v.orders ? 6 : 0)}%`, background: col }} />
                          </div>
                          <span className="muted small">{sharePct}% orders</span>
                        </td>
                        <td>
                          <span className="muted small">
                            {Math.round((v.cancelRate || 0) * 100)}% cancel · {v.returns} ret
                          </span>
                        </td>
                        <td>
                          <button onClick={() => toggle(v.key)}>
                            {isOpen ? 'Hide' : `View (${v.listings.length})`}
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={9} style={{ background: 'var(--surface-2)', padding: 12 }}>
                            <div style={{ display: 'grid', gap: 8 }}>
                              {v.listings.map((item) => (
                                <div key={item.sku} className="row between" style={{ background: 'var(--surface)', padding: '8px 12px', borderRadius: 12, marginBottom: 0 }}>
                                  <div className="row" style={{ flexWrap: 'nowrap', marginBottom: 0 }}>
                                    <Thumb src={item.imageUrl} size={40} />
                                    <div>
                                      <b>{item.title}</b>
                                      <div className="muted small">
                                        {item.sku}{item.productId ? ` · ${item.productId}` : ''} · {item.status}
                                        {item.sellingPrice != null ? ` · ${inr(item.sellingPrice)}` : ''}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="row" style={{ gap: 14, marginBottom: 0 }}>
                                    <span><b>{item.orders}</b> orders</span>
                                    <span><b>{item.units}</b> units</span>
                                    <span><b>{inr(item.revenue)}</b></span>
                                    <Link to={`/products?q=${encodeURIComponent(item.sku)}`}>Open</Link>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            {!rows.length && !load.busy && <Empty>No listings found yet. Sync your Flipkart listings first.</Empty>}
          </div>
        </>
      )}
    </>
  );
}
