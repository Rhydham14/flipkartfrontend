import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import Icon from '../components/icons.jsx';
import { ErrorBox, useAction } from '../components/ui.jsx';
import LiveFeed from '../components/LiveFeed.jsx';
import TodayTasks from '../components/TodayTasks.jsx';
import Overview from './dash/Overview.jsx';
import GlassDash from './dash/GlassDash.jsx';
import { exportCsv } from './dash/shared.jsx';

export default function Dashboard({ refreshKey }) {
  const [period, setPeriod] = useState('30');
  const [d, setD] = useState(null);
  const [view, setView] = useState(() => { try { return localStorage.getItem('dashView') || 'overview'; } catch { return 'overview'; } });
  const load = useAction();
  useEffect(() => { load.run(async () => setD(await api(`/dashboard?days=${period}`))); }, [period, refreshKey]);

  const pick = (v) => {
    setView(v);
    try { localStorage.setItem('dashView', v); } catch {}
  };

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const ready = d?.lastSyncedAt && d.daily;

  return (
    <>
      <div className="row between dash-top">
        <div>
          <h2>Dashboard</h2>
          <div className="muted">
            {greet}.{' '}
            {ready
              ? d.overdue ? `${d.overdue} order${d.overdue > 1 ? 's' : ''} late to send.` : d.dueSoon ? `${d.dueSoon} order${d.dueSoon > 1 ? 's' : ''} to ship today.` : 'Nothing is late.'
              : 'Getting your latest orders from Flipkart…'}
          </div>
        </div>
        <div className="row">
          <div className="seg" role="tablist" aria-label="Dashboard style">
            <button role="tab" aria-selected={view === 'overview'} className={view === 'overview' ? 'on' : ''} onClick={() => pick('overview')}>Overview</button>
            <button role="tab" aria-selected={view === 'glass'} className={view === 'glass' ? 'on' : ''} onClick={() => pick('glass')}>Glass</button>
          </div>
          <select value={period} onChange={(e) => setPeriod(e.target.value)}>
            {[7, 30, 60, 90, 180, 365].map((n) => <option key={n} value={n}>Last {n} days</option>)}
            <option value="all">All time</option>
          </select>
          {ready && <button onClick={() => exportCsv(d.daily)}><Icon name="download" size={16} /> Export</button>}
        </div>
      </div>
      <ErrorBox error={load.error} />

      {ready && (d.overdue > 0 || d.dueSoon > 0) && (
        <div className="alerts">
          {d.overdue > 0 && <Link className="alert late" to="/orders?sla=overdue"><Icon name="clock" size={16} /> {d.overdue} late to send</Link>}
          {d.dueSoon > 0 && <Link className="alert soon" to="/orders?sla=due24"><Icon name="orders" size={16} /> {d.dueSoon} to send today</Link>}
        </div>
      )}

      <TodayTasks refreshKey={refreshKey} />
      <LiveFeed refreshKey={refreshKey} />

      {ready && (view === 'glass' ? <GlassDash d={d} days={d.days} /> : <Overview d={d} days={d.days} />)}
      {d && !d.lastSyncedAt && <div className="empty muted">Getting your orders from Flipkart… this takes a few seconds.</div>}
    </>
  );
}
