import { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Link } from 'react-router-dom';
import { inr } from '../../api';
import { ago, statusText } from '../../labels.js';
import Icon from '../../components/icons.jsx';
import { Thumb } from '../../components/ui.jsx';
import { C, Card, Tile, axis, bucket, deltaText, grid, per, short, tip } from './shared.jsx';

// "Overview" layout: pastel tiles, comparison charts, target card, top products.
export default function Overview({ d, days }) {
  const [target, setTarget] = useState(() => { try { return Number(localStorage.getItem('salesTarget')) || 0; } catch { return 0; } });
  const [editing, setEditing] = useState(false);
  const size = days <= 14 ? 1 : days <= 120 ? 7 : 30;

  const view = useMemo(() => {
    const cur = bucket(d.daily, size);
    const prev = bucket(d.prevDaily, size);
    const today = d.daily[d.daily.length - 1] || {};
    const yday = d.daily[d.daily.length - 2] || {};
    const compare = cur.map((c, i) => ({ label: c.label, now: c.revenue, before: prev[i]?.revenue || 0, unitsNow: c.units, unitsBefore: prev[i]?.units || 0 }));
    const weeklyTarget = target ? (target * size) / 30 : 0;
    const targetRows = cur.map((c) => ({ label: c.label, reality: c.revenue, target: Math.round(weeklyTarget) }));
    const donut = d.byState.map((s, i) => ({ name: statusText(s._id), value: s.count, fill: [C.blue, C.green, C.amber, C.violet, C.pink, C.red][i % 6] }));
    const totalRev = d.topSkus.reduce((a, s) => a + s.revenue, 0) || 1;
    return { cur, compare, today, yday, targetRows, donut, totalRev };
  }, [d, size, target]);

  const saveTarget = (v) => {
    const n = Math.max(0, Math.round(Number(v) || 0));
    setTarget(n);
    try { localStorage.setItem('salesTarget', String(n)); } catch {}
    setEditing(false);
  };
  const pending = (d.overdue || 0) + (d.dueSoon || 0);

  return (
    <>
      <div className="dgrid top">
        <Card title="Today's sales" sub="Sales summary" right={<span className="muted small">Updated {ago(d.lastSyncedAt)}</span>}>
          <div className="tiles">
            <Tile tone="pink" icon="rupee" value={inr(view.today.revenue)} label="Total sales" delta={deltaText(view.today.revenue, view.yday.revenue)} />
            <Tile tone="orange" icon="cart" value={view.today.placed || 0} label="Total orders" delta={deltaText(view.today.placed, view.yday.placed)} />
            <Tile tone="green" icon="products" value={view.today.units || 0} label="Products sold" delta={deltaText(view.today.units, view.yday.units)} />
            <Tile tone="purple" icon="clock" value={pending} label="To send now" delta={<Link to="/orders?group=todo">View orders</Link>} />
          </div>
          <div className="mini-stats">
            <span>Last {days} days: <b>{inr(d.revenue)}</b> from <b>{d.shipments}</b> orders</span>
            <span>Average order <b>{inr(d.avgOrderValue)}</b></span>
            <span>Cancelled <b>{(d.cancelRate * 100).toFixed(1)}%</b></span>
            <span>Returns <b>{d.returnCount}</b></span>
          </div>
        </Card>

        <Card title="Orders over time" sub={`Last ${days} days`}>
          <ResponsiveContainer width="100%" height={230}>
            <LineChart data={view.cur}>
              {grid}
              <XAxis dataKey="label" {...axis} />
              <YAxis allowDecimals={false} {...axis} width={28} />
              <Tooltip {...tip} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="placed" name="Orders" stroke={C.blue} strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="shipped" name="Shipped" stroke={C.green} strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="cancelled" name="Cancelled" stroke={C.red} strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="dgrid three">
        <Card title="Total revenue" sub="This period vs the one before">
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={view.compare} barGap={2}>
              {grid}
              <XAxis dataKey="label" {...axis} />
              <YAxis {...axis} width={36} tickFormatter={short} />
              <Tooltip {...tip} formatter={(v) => inr(v)} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="now" name="This period" fill={C.blue} radius={[6, 6, 0, 0]} maxBarSize={18} />
              <Bar dataKey="before" name="Before" fill={C.green} radius={[6, 6, 0, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Items sold" sub="This period vs the one before">
          <ResponsiveContainer width="100%" height={230}>
            <AreaChart data={view.compare}>
              <defs>
                <linearGradient id="gNow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.green} stopOpacity=".45" /><stop offset="1" stopColor={C.green} stopOpacity="0" /></linearGradient>
                <linearGradient id="gBefore" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.blue} stopOpacity=".3" /><stop offset="1" stopColor={C.blue} stopOpacity="0" /></linearGradient>
              </defs>
              {grid}
              <XAxis dataKey="label" {...axis} />
              <YAxis allowDecimals={false} {...axis} width={28} />
              <Tooltip {...tip} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Area type="monotone" dataKey="unitsBefore" name="Before" stroke={C.blue} strokeWidth={2} fill="url(#gBefore)" />
              <Area type="monotone" dataKey="unitsNow" name="This period" stroke={C.green} strokeWidth={2.5} fill="url(#gNow)" />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card
          title="Target vs reality"
          sub={per(size)}
          right={editing ? null : <button className="mini" onClick={() => setEditing(true)}>{target ? 'Change target' : 'Set target'}</button>}
        >
          {editing && (
            <form className="row" onSubmit={(e) => { e.preventDefault(); saveTarget(e.target.elements.t.value); }}>
              <input name="t" type="number" min="0" defaultValue={target || ''} placeholder="Monthly sales target in ₹" autoFocus />
              <button className="primary" type="submit">Save</button>
            </form>
          )}
          {target ? (
            <>
              <ResponsiveContainer width="100%" height={170}>
                <BarChart data={view.targetRows} barGap={2}>
                  {grid}
                  <XAxis dataKey="label" {...axis} />
                  <YAxis {...axis} width={36} tickFormatter={short} />
                  <Tooltip {...tip} formatter={(v) => inr(v)} />
                  <Bar dataKey="reality" name="Reality" fill={C.green} radius={[6, 6, 0, 0]} maxBarSize={16} />
                  <Bar dataKey="target" name="Target" fill={C.amber} radius={[6, 6, 0, 0]} maxBarSize={16} />
                </BarChart>
              </ResponsiveContainer>
              <div className="tr-rows">
                <div><span className="tr-ico green"><Icon name="rupee" size={14} /></span><div><b>Reality sales</b><div className="muted small">Last {days} days</div></div><strong className="green-t">{inr(d.revenue)}</strong></div>
                <div><span className="tr-ico amber"><Icon name="traffic" size={14} /></span><div><b>Target sales</b><div className="muted small">{inr(target)} per month</div></div><strong className="amber-t">{inr((target * days) / 30)}</strong></div>
              </div>
            </>
          ) : (
            !editing && <div className="muted" style={{ padding: '30px 0', textAlign: 'center' }}>Set a monthly sales target to see how you are doing against it.</div>
          )}
        </Card>
      </div>

      <div className="dgrid three">
        <Card title="Top products" sub="By sales" className="span2">
          <div className="tp">
            <div className="tp-head"><span>#</span><span>Product</span><span>Popularity</span><span>Sales</span></div>
            {d.topSkus.slice(0, 6).map((s, i) => {
              const share = Math.round((s.revenue / view.totalRev) * 100);
              const col = [C.blue, C.green, C.violet, C.amber, C.pink, C.red][i % 6];
              return (
                <div className="tp-row" key={s.sku}>
                  <span className="muted">{String(i + 1).padStart(2, '0')}</span>
                  <span className="tp-name"><Thumb src={s.image} size={34} /><span>{s.title}<span className="muted small"> · {s.units} sold · {inr(s.revenue)}</span></span></span>
                  <span className="tp-bar"><i style={{ width: `${Math.max(share, 4)}%`, background: col }} /></span>
                  <span className="tp-pct" style={{ color: col, background: `color-mix(in srgb, ${col} 14%, transparent)` }}>{share}%</span>
                </div>
              );
            })}
            {!d.topSkus.length && <div className="muted" style={{ padding: 20, textAlign: 'center' }}>No sales in this period.</div>}
          </div>
        </Card>

        <Card title="Orders by status" sub={`Last ${days} days`}>
          {d.byState.length ? (
            <>
              <ResponsiveContainer width="100%" height={170}>
                <PieChart>
                  <Pie data={view.donut} dataKey="value" nameKey="name" innerRadius={48} outerRadius={74} paddingAngle={3} stroke="none">
                    {view.donut.map((s) => <Cell key={s.name} fill={s.fill} />)}
                  </Pie>
                  <Tooltip {...tip} />
                </PieChart>
              </ResponsiveContainer>
              <div className="legend">
                {view.donut.map((s) => <div key={s.name}><i style={{ background: s.fill }} />{s.name}<b>{s.value}</b></div>)}
              </div>
            </>
          ) : <div className="muted" style={{ padding: 30, textAlign: 'center' }}>No orders in this period.</div>}
        </Card>
      </div>

      {d.topVerticals?.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="dcard-head">
            <div><h3>Orders by vertical</h3><div className="muted small">Last {days} days · pick your best-performing Flipkart vertical</div></div>
            <Link to="/verticals">View all verticals</Link>
          </div>
          <div className="tp">
            <div className="tp-head"><span>#</span><span>Vertical</span><span>Order share</span><span>Orders</span></div>
            {d.topVerticals.map((v, i) => {
              const share = Math.round((v.orderShare || 0) * 100);
              const col = [C.blue, C.green, C.violet, C.amber, C.pink, C.red][i % 6];
              return (
                <div className="tp-row" key={v.key}>
                  <span className="muted">{String(i + 1).padStart(2, '0')}</span>
                  <span className="tp-name">
                    <span>
                      {v.name}
                      <span className="muted small"> · {v.activeListingsCount} listings · {v.ordersPerListing}/listing · {inr(v.revenue)}</span>
                      {v.primaryCategoryPath && <div className="muted small">{v.primaryCategoryPath}</div>}
                    </span>
                  </span>
                  <span className="tp-bar"><i style={{ width: `${Math.max(share, v.orders ? 4 : 0)}%`, background: col }} /></span>
                  <span className="tp-pct" style={{ color: col, background: `color-mix(in srgb, ${col} 14%, transparent)` }}>{v.orders}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="dgrid three">
        <Card title="Volume vs cancellations" sub={per(size)}>
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={view.cur}>
              {grid}
              <XAxis dataKey="label" {...axis} />
              <YAxis allowDecimals={false} {...axis} width={28} />
              <Tooltip {...tip} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="shipped" name="Shipped" stackId="a" fill={C.blue} maxBarSize={18} />
              <Bar dataKey="cancelled" name="Cancelled" stackId="a" fill={C.green} radius={[6, 6, 0, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Traffic" sub={d.traffic?.updatedAt ? `Updated ${ago(d.traffic.updatedAt)}` : 'From your Seller Hub report'} right={<Link to="/traffic">{d.traffic ? 'Upload newer' : 'Upload report'}</Link>} className="span2">
          {d.traffic ? (
            <div className="tiles">
              <Tile tone="pink" icon="traffic" value={(d.traffic.impressions || 0).toLocaleString('en-IN')} label="Impressions" delta={<span className="muted">{d.traffic.from ? `${d.traffic.from} to ${d.traffic.to}` : 'imported report'}</span>} />
              <Tile tone="orange" icon="grid" value={(d.traffic.clicks || 0).toLocaleString('en-IN')} label="Clicks" delta={<span className="muted">{d.traffic.ctr != null ? (d.traffic.ctr * 100).toFixed(2) + '% of impressions' : ''}</span>} />
              <Tile tone="green" icon="cart" value={(d.traffic.addToCart || 0).toLocaleString('en-IN')} label="Add to cart" delta={<span className="muted"> </span>} />
              <Tile tone="purple" icon="orders" value={(d.traffic.orders || 0).toLocaleString('en-IN')} label="Orders" delta={<span className="muted"> </span>} />
            </div>
          ) : (
            <p className="muted">Impressions, clicks and add-to-cart are not available from Flipkart's API. Upload the Seller Hub traffic report to see them here.</p>
          )}
        </Card>
      </div>
    </>
  );
}
