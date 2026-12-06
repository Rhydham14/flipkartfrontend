import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { ago } from '../labels.js';
import Icon from './icons.jsx';

const POLL_MS = 15000;
const SEEN_KEY = 'notifSeenAt';
const TASKS_KEY = 'notifTasksSeen';

const read = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

const KIND = {
  new_order: ['orders', 'var(--primary)'],
  label_ready: ['send', 'var(--ok)'],
  listing_live: ['check', 'var(--ok)'],
  sale_recorded: ['cart', 'var(--ok)'],
  return_recorded: ['returns', 'var(--bad)'],
  inventory_alert: ['products', 'var(--warn)'],
  unmapped_sku: ['link', 'var(--primary)'],
  task: ['check', 'var(--warn)'],
};

export function showOsNotification(title, body, tag) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body, tag });
  } catch {
    if (typeof navigator !== 'undefined' && navigator.serviceWorker?.getRegistration) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        reg?.showNotification?.(title, { body, tag });
      }).catch(() => {});
    }
  }
}

// Polls the server for new orders, orders ready for a label, and today's open tasks.
// "Unread" is remembered per browser. Desktop pop-ups only work while the app is open in a tab.
export function useNotifications(enabled) {
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState(() => read(SEEN_KEY) || new Date().toISOString());
  const [tasksSeen, setTasksSeen] = useState(() => read(TASKS_KEY));
  const [perm, setPerm] = useState(() => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission));
  const known = useRef(null); // ids already seen, so only truly new ones pop up

  useEffect(() => { if (!read(SEEN_KEY)) write(SEEN_KEY, seenAt); }, []);

  const load = useCallback(async () => {
    try {
      const d = await api('/notifications');
      setData(d);
      const ids = new Set(d.events.map((e) => e.id));
      if (known.current) {
        const fresh = d.events.filter((e) => !known.current.has(e.id) && new Date(e.at) > new Date(read(SEEN_KEY) || 0));
        if (fresh.some((e) => e.type === 'sale_recorded' || e.type === 'return_recorded' || e.type === 'unmapped_sku')) {
          window.dispatchEvent(new Event('accounts-changed'));
        }
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          fresh.slice(0, 3).forEach((e) => showOsNotification(e.title, e.text, e.id));
          if (fresh.length > 3) showOsNotification('Seller Hub Pro', `${fresh.length - 3} more updates`, 'more');
        }
      }
      known.current = ids;
    } catch {}
  }, []);

  useEffect(() => {
    if (!enabled) return;
    load();
    const t = setInterval(load, POLL_MS);
    return () => clearInterval(t);
  }, [enabled, load]);

  const events = data?.events || [];
  const unreadEvents = events.filter((e) => new Date(e.at) > new Date(seenAt)).length;
  const taskSig = data ? `${data.now.slice(0, 10)}:${data.tasks.open}` : '';
  const tasksUnread = !!data && data.tasks.open > 0 && tasksSeen !== taskSig;
  const count = unreadEvents + (tasksUnread ? 1 : 0);

  const markRead = () => {
    const now = new Date().toISOString();
    write(SEEN_KEY, now); setSeenAt(now);
    if (taskSig) { write(TASKS_KEY, taskSig); setTasksSeen(taskSig); }
  };
  const askPermission = async () => {
    if (typeof Notification === 'undefined') return;
    setPerm(await Notification.requestPermission());
  };

  return { data, events, count, unreadEvents, tasksUnread, seenAt, open, setOpen, markRead, perm, askPermission };
}

export function BellButton({ n, className = '', label = false }) {
  return (
    <button className={'bell-btn ' + className} aria-label="Notifications" title="Notifications" onClick={() => n.setOpen(!n.open)}>
      <span className="ico bell-ico">
        <Icon name="bell" size={18} />
        {n.count > 0 && <span className="bell-badge">{n.count > 9 ? '9+' : n.count}</span>}
      </span>
      {label && <span className="label">Notifications</span>}
    </button>
  );
}

export function NotificationPanel({ n }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!n.open) return;
    const t = setInterval(() => tick((x) => x + 1), 30000); // keeps "2 min ago" fresh
    return () => clearInterval(t);
  }, [n.open]);
  if (!n.open) return null;

  const d = n.data;
  const close = () => { n.markRead(); n.setOpen(false); };
  return (
    <>
      <div className="notif-bg" onClick={() => n.setOpen(false)} />
      <div className="notif-panel card" role="dialog" aria-label="Notifications">
        <div className="notif-head">
          <h3>Notifications</h3>
          <button className="mini" onClick={n.markRead} disabled={!n.count}>Mark all read</button>
          <button className="notif-x" aria-label="Close" onClick={() => n.setOpen(false)}><Icon name="close" size={16} /></button>
        </div>

        {d && (d.pending.toPack > 0 || d.pending.readyToPrint > 0 || d.pending.lowStock > 0 || d.pending.unmappedSkus > 0) && (
          <div className="notif-sum">
            {d.pending.toPack > 0 && <Link to="/orders?group=todo" onClick={close}><b>{d.pending.toPack}</b> to pack</Link>}
            {d.pending.readyToPrint > 0 && <Link to="/orders?group=todo" onClick={close}><b>{d.pending.readyToPrint}</b> ready to print</Link>}
            {d.pending.lowStock > 0 && <Link to="/accounts/inventory" onClick={close}><b>{d.pending.lowStock}</b> low stock</Link>}
            {d.pending.unmappedSkus > 0 && <Link to="/accounts/sales?tab=unmapped" onClick={close}><b>{d.pending.unmappedSkus}</b> unmapped</Link>}
          </div>
        )}

        <div className="notif-list">
          {d && d.tasks.open > 0 && (
            <Link to="/tasks" className={'notif-row' + (n.tasksUnread ? ' unread' : '')} onClick={close}>
              <span className="feed-ico" style={{ color: KIND.task[1], background: `color-mix(in srgb, ${KIND.task[1]} 14%, transparent)` }}><Icon name={KIND.task[0]} size={15} /></span>
              <span className="notif-body">
                <b>Today's tasks</b>
                <span className="muted small">
                  {d.tasks.open} to do{d.tasks.high ? `, ${d.tasks.high} urgent` : ''}
                  {d.tasks.items[0] ? `: ${d.tasks.items[0].title}` : ''}
                </span>
              </span>
            </Link>
          )}
          {n.events.map((e) => {
            const [icon, color] = KIND[e.type] || KIND.new_order;
            const unread = new Date(e.at) > new Date(n.seenAt);
            return (
              <Link key={e.id} to={e.link} className={'notif-row' + (unread ? ' unread' : '')} onClick={close}>
                <span className="feed-ico" style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}><Icon name={icon} size={15} /></span>
                <span className="notif-body">
                  <b>{e.title}</b>
                  <span className="muted small">{e.text}</span>
                </span>
                <span className="muted small notif-time">{ago(e.at)}</span>
              </Link>
            );
          })}
          {d && !n.events.length && d.tasks.open === 0 && <div className="muted small notif-empty">You're all caught up. Orders, sales, returns, and inventory alerts will show here.</div>}
          {!d && <div className="muted small notif-empty">Loading…</div>}
        </div>

        {n.perm === 'default' && (
          <button className="notif-perm" onClick={n.askPermission}>Turn on desktop alerts</button>
        )}
        {n.perm === 'denied' && <div className="muted small notif-foot">Desktop alerts are blocked in this browser's site settings.</div>}
        {n.perm === 'granted' && <div className="muted small notif-foot">Desktop alerts on. They work while this app is open in a tab.</div>}
      </div>
    </>
  );
}
