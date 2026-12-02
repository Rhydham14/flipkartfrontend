import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, dt } from '../api';
import Icon from '../components/icons.jsx';
import { ErrorBox, useAction } from '../components/ui.jsx';

const PRI = { high: ['Urgent', 'late'], medium: ['Today', 'soon'], low: ['When free', 'info'] };
const SRC = { rule: 'Checked from your data', ai: 'Planned by Gemini', me: 'Added by you' };

export function TaskCard({ t, onToggle, onDelete, hubUrl, compact }) {
  const [p, pc] = PRI[t.priority] || PRI.medium;
  return (
    <div className={'task' + (t.done ? ' done' : '') + (t.priority === 'high' && !t.done ? ' urgent' : '')}>
      <input type="checkbox" checked={t.done} onChange={() => onToggle(t)} aria-label="Mark as done" />
      <div className="task-body">
        <div className="task-title">{t.title}</div>
        {!compact && t.detail && <div className="muted small">{t.detail}</div>}
        {!compact && t.evidence && <div className="task-evidence small">Based on: {t.evidence}</div>}
        <div className="task-tags">
          <span className={'tag ' + pc}>{p}</span>
          <span className={'tag ' + (t.where === 'hub' ? 'soon' : 'info')}>{t.where === 'hub' ? 'In Seller Hub' : t.where === 'other' ? 'Outside the app' : 'In this app'}</span>
          {t.area === 'research' && <span className="tag good">Research idea</span>}
          {!compact && <span className="muted small">{t.autoResolved ? 'Resolved automatically' : SRC[t.source]}</span>}
        </div>
      </div>
      <div className="task-actions">
        {!t.done && t.where !== 'hub' && t.link && <Link className="btn" to={t.link}>{t.link.startsWith('/products?map=') ? (t.area === 'research' ? 'View this product' : 'Map this product') : 'Open'}</Link>}
        {!t.done && t.where === 'hub' && <a className="btn" href={hubUrl} target="_blank" rel="noreferrer">Seller Hub ↗</a>}
        {onDelete && t.source === 'me' && <button className="mini" onClick={() => onDelete(t)}>Delete</button>}
      </div>
    </div>
  );
}

export function useTasks(refreshKey) {
  const [data, setData] = useState(null);
  const load = useCallback(() => api('/tasks').then(setData).catch(() => {}), []);
  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load, refreshKey]);
  const toggle = async (t) => {
    setData((d) => d && { ...d, tasks: d.tasks.map((x) => (x._id === t._id ? { ...x, done: !x.done } : x)) }); // instant
    await api('/tasks/' + t._id, { method: 'PATCH', body: { done: !t.done } }).catch(() => {});
    load();
  };
  return { data, load, toggle };
}

export default function Tasks({ refreshKey }) {
  const { data, load, toggle } = useTasks(refreshKey);
  const [tab, setTab] = useState('open');
  const [title, setTitle] = useState('');
  const gen = useAction();
  const add = useAction();

  if (!data) return <p className="muted">Loading today's tasks…</p>;
  const all = data.tasks;
  const open = all.filter((t) => !t.done);
  const done = all.filter((t) => t.done);
  const shown = tab === 'open' ? open : tab === 'app' ? open.filter((t) => t.where === 'app' && t.area !== 'research') : tab === 'research' ? open.filter((t) => t.area === 'research') : tab === 'hub' ? open.filter((t) => t.where === 'hub') : done;
  const pct = all.length ? Math.round((done.length / all.length) * 100) : 0;

  const plan = () => gen.run(async () => { await api('/tasks/generate', { method: 'POST' }); load(); });
  const addTask = () => add.run(async () => { await api('/tasks', { method: 'POST', body: { title } }); setTitle(''); load(); });
  const del = async (t) => { await api('/tasks/' + t._id, { method: 'DELETE' }).catch(() => {}); load(); };

  return (
    <>
      <div className="row between dash-top">
        <div>
          <h2>Today's tasks</h2>
          <div className="muted">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} · {done.length} of {all.length} done</div>
        </div>
        <button className="primary" disabled={gen.busy || !data.ai.configured} onClick={plan} title={data.ai.configured ? '' : 'Add your Gemini key in Settings first'}>
          <Icon name="sparkle" size={16} /> {gen.busy ? 'Gemini is reading your store…' : data.ai.at ? 'Plan again with Gemini' : 'Plan my day with Gemini'}
        </button>
      </div>
      <div className="bar" style={{ marginBottom: 14 }}><div style={{ width: `${pct}%` }} /></div>

      <ErrorBox error={gen.error} />
      {!data.ai.configured && <div className="infobox">Add a free Gemini key in <Link to="/settings">Settings</Link> and Gemini will read all your store data every morning and plan your day. Until then you see the checks worked out from your data.</div>}
      {data.ai.configured && data.ai.error && !data.ai.at && <div className="errbox">Gemini could not plan the day: {data.ai.error}</div>}
      {data.ai.at && (
        <div className="muted small" style={{ marginBottom: 10 }}>
          Gemini checked your data at {dt(data.ai.at)} and {data.ai.count === 0 ? 'found nothing that needs action. New tasks appear automatically when your orders, stock or returns change.' : `planned ${data.ai.count ?? ''} task${data.ai.count === 1 ? '' : 's'}.`} It plans every morning and again whenever your Flipkart data changes. Orders, stock and sales tasks use only your own data.
        </div>
      )}

      {data.ai.configured && (
        <div className="muted small" style={{ marginBottom: 10 }}>
          Product research: {data.ai.watching > 0 ? `${data.ai.watching} product idea${data.ai.watching === 1 ? ' is' : 's are'} being tracked.` : 'no ideas are being tracked yet.'} The app records Flipkart's public rating counts for them every day. A research task appears only when those ratings have really risen between the app's own records, so nothing is guessed.
        </div>
      )}
      <div className="row tabs">
        {[['open', `To do (${open.length})`], ['app', 'In this app'], ['research', 'Research'], ['hub', 'In Seller Hub'], ['done', `Done (${done.length})`]].map(([k, l]) => (
          <button key={k} className={tab === k ? 'primary' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      <div className="card">
        {shown.map((t) => <TaskCard key={t._id} t={t} onToggle={toggle} onDelete={del} hubUrl={data.hubUrl} />)}
        {!shown.length && (
          <div className="empty muted">{tab === 'done' ? 'Nothing finished yet today.' : all.length ? 'Nothing left here. Nice work.' : 'Nothing needs doing right now.'}</div>
        )}
      </div>

      <div className="card">
        <h3>Add your own task</h3>
        <div className="row">
          <input className="grow" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && title.trim() && addTask()} placeholder="e.g. Call the packaging supplier" />
          <button disabled={add.busy || !title.trim()} onClick={addTask}>Add</button>
        </div>
        <ErrorBox error={add.error} />
      </div>
    </>
  );
}
