import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, dt, inr } from '../api';
import Icon from '../components/icons.jsx';
import { Empty, ErrorBox, Stat, Thumb, useAction } from '../components/ui.jsx';
import { C, axis, grid, tip } from './dash/shared.jsx';

const TREND_TAG = {
  rising: ['Rising', 'good'],
  steady: ['Steady', 'info'],
  cooling: ['Cooling', 'soon'],
  traffic_signal: ['Traffic signal', 'info'],
  quiet: ['Slow', 'soon'],
};

const RISK_TAG = {
  critical: ['Out / <3d stock', 'late'],
  warning: ['Low for period', 'soon'],
  ok: ['In stock', 'good'],
};

const money = (n) => {
  const v = Math.round(Number(n) || 0);
  return (v < 0 ? '-₹' : '₹') + Math.abs(v).toLocaleString('en-IN');
};

export default function Predictions({ refreshKey }) {
  const [horizon, setHorizon] = useState('7');
  const [filter, setFilter] = useState('all'); // all | urgent | stockout | unmapped
  const [q, setQ] = useState('');
  const [data, setData] = useState(null);
  const [ai, setAi] = useState(null);
  const load = useAction();
  const aiAct = useAction();

  const reload = useCallback(
    () => load.run(async () => setData(await api(`/predictions?horizon=${horizon}`))),
    [horizon]
  );

  useEffect(() => {
    reload();
  }, [reload, refreshKey]);

  const askAi = () =>
    aiAct.run(async () => {
      setAi(await api('/predictions/ai', { method: 'POST', body: { horizon: Number(horizon) } }));
    });

  const filteredSkus = useMemo(() => {
    const list = data?.skuPredictions || [];
    const rx = q.trim().toLowerCase();
    return list.filter((s) => {
      if (filter === 'urgent' && s.nextOrderInDays !== 0 && s.nextOrderInDays !== 1 && s.trend !== 'rising') return false;
      if (filter === 'stockout' && s.stockoutRisk === 'ok') return false;
      if (filter === 'unmapped' && s.ogMapped) return false;
      if (rx) {
        return (
          String(s.sku || '').toLowerCase().includes(rx) ||
          String(s.title || '').toLowerCase().includes(rx) ||
          String(s.vertical || '').toLowerCase().includes(rx)
        );
      }
      return true;
    });
  }, [data, filter, q]);

  const s = data?.summary || {};
  const accInfo = data?.accounts || {};
  const cov = data?.dataCoverage || {};

  return (
    <>
      <div className="row between dash-top">
        <div>
          <h2>Next order prediction</h2>
          <p className="muted">
            Combined forecast powered by Hub orders, returns, listings &amp; traffic reports plus Accounts OG stock, settlements &amp; expenses.
          </p>
        </div>
        <div className="row">
          <select value={horizon} onChange={(e) => setHorizon(e.target.value)} aria-label="Forecast horizon">
            <option value="7">Next 7 days</option>
            <option value="14">Next 14 days</option>
            <option value="30">Next 30 days</option>
          </select>
          <button onClick={reload} disabled={load.busy}>
            <Icon name="refresh" size={16} /> Refresh
          </button>
          <button className="primary" onClick={askAi} disabled={aiAct.busy || !data}>
            <Icon name="sparkle" size={16} /> {aiAct.busy ? 'Analysing…' : 'AI forecast'}
          </button>
        </div>
      </div>

      <ErrorBox error={load.error || aiAct.error} />

      {!data && load.busy && <div className="muted">Analysing Hub &amp; Accounts data…</div>}

      {data && (
        <>
          <div className="infobox" style={{ marginBottom: 14 }}>
            <b>Data connected:</b> {cov.shipments90d} orders (90d) · {cov.returns90d} returns · {cov.activeListings} active listings ·{' '}
            {cov.trafficRows} traffic rows ({Number(cov.trafficImpressions || 0).toLocaleString('en-IN')} impressions) ·{' '}
            {accInfo.started ? (
              <>
                {cov.ogInventoryCount} OG inventory SKUs · {cov.skuMappingsCount} SKU maps · {cov.sales60d} settled sales
              </>
            ) : (
              <span>Accounts not started yet (showing Hub forecast + estimated settlement)</span>
            )}
          </div>

          <div className="grid stats">
            <Stat
              label="Next 24h orders"
              value={s.tomorrowOrders}
              icon="clock"
              sub={`Avg ${s.dailyOrderRate}/day (${s.trend})`}
            />
            <Stat
              label={`Next ${data.horizon}d orders`}
              value={s.expectedOrders}
              icon="orders"
              sub={`Range ${s.lowOrders}–${s.highOrders} · ~${s.expectedUnits} units`}
            />
            <Stat
              label={`Predicted settlement (${data.horizon}d)`}
              value={money(s.expectedSettlement)}
              icon="rupee"
              sub={`Gross ${money(s.expectedGrossRevenue)}`}
            />
            <Stat
              label={`Predicted net profit (${data.horizon}d)`}
              value={money(s.expectedNetAfterExpenses)}
              icon="traffic"
              tone={s.expectedNetAfterExpenses < 0 ? 'bad' : ''}
              sub={`Product ${money(s.expectedProductProfit)} − Exp ${money(s.proratedExpenses)}`}
            />
            <Stat
              label="Restock budget needed"
              value={money(accInfo.totalRestockCost)}
              icon="bank"
              tone={accInfo.criticalRestockCount > 0 ? 'warn' : ''}
              sub={
                accInfo.started
                  ? `Bank ${money(accInfo.bankBalance)} · ${accInfo.coveredByBank ? 'Covered' : 'Shortfall'}`
                  : 'Start Accounts to track bank'
              }
            />
            <Stat
              label="Risk & payment mix"
              value={`${s.returnRate}% ret`}
              icon="returns"
              sub={
                s.prepaidShare !== null
                  ? `~${s.expectedReturns} return(s) · ${s.prepaidShare}% Prepaid / ${s.codShare}% COD`
                  : `~${s.expectedReturns} expected return(s)`
              }
            />
          </div>

          {ai && (
            <div className="card" style={{ borderLeft: '4px solid #6366f1' }}>
              <div className="row between" style={{ marginBottom: 6 }}>
                <h3 style={{ margin: 0 }}>
                  <Icon name="sparkle" size={18} /> Gemini AI Forecast
                </h3>
                <span className="muted small">{ai.model} · {dt(ai.generatedAt)}</span>
              </div>
              {ai.headline && <p style={{ fontWeight: 700, marginBottom: 6 }}>{ai.headline}</p>}
              {ai.summary && <p className="muted">{ai.summary}</p>}
              <div className="dgrid three" style={{ marginTop: 10 }}>
                <div>
                  <b>Opportunities</b>
                  <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                    {(ai.opportunities || []).map((x, idx) => <li key={idx} className="small">{x}</li>)}
                  </ul>
                </div>
                <div>
                  <b>Risks to watch</b>
                  <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                    {(ai.risks || []).map((x, idx) => <li key={idx} className="small">{x}</li>)}
                  </ul>
                </div>
                <div>
                  <b>Action plan</b>
                  <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                    {(ai.actionPlan || []).map((x, idx) => <li key={idx} className="small">{x}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          )}

          <div className="dgrid two">
            <div className="card">
              <h3>Daily orders: past 14d actual vs next {data.horizon}d predicted</h3>
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer>
                  <BarChart data={data.timeline}>
                    {grid}
                    <XAxis dataKey="label" {...axis} />
                    <YAxis {...axis} />
                    <Tooltip {...tip} />
                    <Legend />
                    <Bar isAnimationActive={false} dataKey="actualOrders" name="Actual orders" fill={C.blue} radius={[6, 6, 0, 0]} />
                    <Bar isAnimationActive={false} dataKey="predictedOrders" name="Predicted orders" fill={C.violet} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <h3>Orders by day of week (last 60d)</h3>
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer>
                  <BarChart data={data.weekdayPattern}>
                    {grid}
                    <XAxis dataKey="name" {...axis} />
                    <YAxis {...axis} />
                    <Tooltip {...tip} />
                    <Bar isAnimationActive={false} dataKey="avgOrders" name="Avg orders / day" fill={C.green} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {data.ogRestockAlerts.length > 0 && (
            <div className="card">
              <div className="row between" style={{ marginBottom: 8 }}>
                <div>
                  <h3 style={{ margin: 0 }}>Accounts OG stock &amp; restock plan</h3>
                  <div className="muted small">
                    Combines single &amp; combo Flipkart SKUs mapped to each OG SKU in Accounts Inventory.
                  </div>
                </div>
                <Link to="/accounts/inventory" className="btn mini">Open Inventory</Link>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>OG SKU</th>
                    <th>In stock</th>
                    <th>Predicted / day</th>
                    <th>Days left</th>
                    <th>Buy qty ({data.horizon + 7}d cover)</th>
                    <th>Est. purchase cost</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.ogRestockAlerts.slice(0, 12).map((r) => {
                    const [lbl, tone] = RISK_TAG[r.urgency] || RISK_TAG.ok;
                    return (
                      <tr key={r.ogSku}>
                        <td>
                          <b>{r.title}</b>
                          <div className="muted small mono">{r.ogSku} · FK: {r.fkSkus.join(', ')}</div>
                        </td>
                        <td>{r.stock}</td>
                        <td>{r.dailyUnits}</td>
                        <td>{r.daysLeft !== null ? `${r.daysLeft}d` : '—'}</td>
                        <td><b>{r.recommendedBuyUnits > 0 ? `+${r.recommendedBuyUnits}` : '0'}</b></td>
                        <td>{money(r.estimatedBuyCost)}</td>
                        <td><span className={'tag ' + tone}>{lbl}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {(data.verticalForecast.length > 0 || data.topCities.length > 0) && (
            <div className="dgrid two">
              <div className="card">
                <h3>Predicted demand by Vertical</h3>
                {data.verticalForecast.length === 0 ? (
                  <Empty>No vertical demand data yet.</Empty>
                ) : (
                  <table>
                    <thead><tr><th>Vertical</th><th>Next {data.horizon}d units</th><th>Est. profit</th></tr></thead>
                    <tbody>
                      {data.verticalForecast.map((v) => (
                        <tr key={v.vertical}>
                          <td><b>{v.vertical}</b> <span className="muted small">({v.skus} SKUs)</span></td>
                          <td>{v.predictedUnits}</td>
                          <td className={v.predictedProfit < 0 ? 'bad-t' : 'green-t'}>{money(v.predictedProfit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="card">
                <h3>Top buyer cities (last 60d)</h3>
                {data.topCities.length === 0 ? (
                  <Empty>No city data yet.</Empty>
                ) : (
                  <table>
                    <thead><tr><th>City</th><th>Orders (60d)</th></tr></thead>
                    <tbody>
                      {data.topCities.map((c) => (
                        <tr key={c.city}><td>{c.city}</td><td><b>{c.orders}</b></td></tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          <div className="card">
            <div className="row between" style={{ marginBottom: 10 }}>
              <div>
                <h3 style={{ margin: 0 }}>SKU-level next order predictions</h3>
                <div className="muted small">
                  Expected next order timing, {data.horizon}-day unit forecast, traffic signal, stock cover &amp; profit.
                </div>
              </div>
              {accInfo.unmappedActiveSkus > 0 && (
                <Link to="/accounts/product-sku" className="btn mini">
                  Map {accInfo.unmappedActiveSkus} unmapped SKU(s)
                </Link>
              )}
            </div>

            <div className="row tabs" style={{ marginBottom: 10 }}>
              {[
                ['all', `All (${data.skuPredictions.length})`],
                ['urgent', 'Due soon / Rising'],
                ['stockout', 'Low stock risk'],
                ['unmapped', 'Unmapped in Accounts'],
              ].map(([k, lbl]) => (
                <button key={k} className={filter === k ? 'primary' : ''} onClick={() => setFilter(k)}>{lbl}</button>
              ))}
            </div>
            <input
              className="search"
              placeholder="Search SKU, title or vertical"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />

            {filteredSkus.length === 0 ? (
              <Empty>No matching SKUs for this filter.</Empty>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Next order</th>
                    <th>Next {data.horizon}d forecast</th>
                    <th>History &amp; Traffic</th>
                    <th>Stock cover</th>
                    <th>Unit &amp; {data.horizon}d profit</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSkus.map((x) => {
                    const [trendLbl, trendTone] = TREND_TAG[x.trend] || TREND_TAG.steady;
                    const [riskLbl, riskTone] = RISK_TAG[x.stockoutRisk] || RISK_TAG.ok;
                    return (
                      <tr key={x.sku}>
                        <td>
                          <div className="row" style={{ flexWrap: 'nowrap', marginBottom: 0 }}>
                            <Thumb src={x.imageUrl} size={42} />
                            <div>
                              <b>{x.title}</b>
                              <div className="muted small mono">
                                {x.sku} · {inr(x.sellingPrice)}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div><b>{x.nextOrderLabel}</b></div>
                          <span className={'tag ' + trendTone}>{trendLbl}</span>
                        </td>
                        <td>
                          <div><b>{x.predictedUnits}</b> units ({x.predictedOrders} orders)</div>
                          <div className="muted small">{x.confidence} confidence</div>
                        </td>
                        <td>
                          <div className="small">7d: <b>{x.sold7d}</b> · 30d: <b>{x.sold30d}</b> · Ret: {Math.round(x.returnRate * 100)}%</div>
                          {x.traffic ? (
                            <div className="muted small">
                              {Number(x.traffic.impressions).toLocaleString('en-IN')} imp · {x.traffic.clicks} clicks ({x.traffic.ctr ?? 0}% CTR)
                            </div>
                          ) : (
                            <div className="muted small">No traffic import</div>
                          )}
                        </td>
                        <td>
                          <div>
                            {x.effectiveStock !== null ? (
                              <>
                                <b>{x.effectiveStock}</b> left{' '}
                                {x.daysOfStockLeft !== null && <span className="muted small">({x.daysOfStockLeft}d)</span>}
                              </>
                            ) : '—'}
                          </div>
                          <span className={'tag ' + riskTone}>{riskLbl}</span>
                          {!x.ogMapped && <div className="muted small">Not mapped in Accounts</div>}
                        </td>
                        <td>
                          <div className={x.predictedProfit < 0 ? 'bad-t' : 'green-t'}>
                            <b>{money(x.predictedProfit)}</b>
                          </div>
                          <div className="muted small">
                            {money(x.unitProfit)}/u (Settle {money(x.unitSettlement)})
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </>
  );
}
