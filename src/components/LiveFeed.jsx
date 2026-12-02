import { useEffect, useState } from 'react';
import { api } from '../api';
import { ago } from '../labels.js';
import Icon from './icons.jsx';

const KIND = {
  order: ['orders', 'var(--primary)'],
  return: ['returns', 'var(--warn)'],
  listing: ['products', 'var(--ok)'],
};

// "What just changed at Flipkart": new orders, status changes, price and stock changes, found by the server every minute.
export default function LiveFeed({ refreshKey }) {
  const [rows, setRows] = useState(null);
  const [all, setAll] = useState(false);
  const [, tick] = useState(0);

  useEffect(() => {
    let off = false;
    const load = () => api('/changes?limit=30').then((r) => { if (!off) setRows(r); }).catch(() => {});
    load();
    const t = setInterval(load, 15000);
    const clock = setInterval(() => tick((x) => x + 1), 30000); // keeps "2 min ago" fresh
    return () => { off = true; clearInterval(t); clearInterval(clock); };
  }, [refreshKey]);

  const shown = rows ? (all ? rows : rows.slice(0, 6)) : [];
  return (
    <div className="card feed">
      <div className="dcard-head">
        <div>
          <h3><span className="live-dot" /> Live updates</h3>
          <div className="muted small">Checked against Flipkart every minute. Changes are saved as they happen.</div>
        </div>
        {rows && rows.length > 6 && <button className="mini" onClick={() => setAll(!all)}>{all ? 'Show less' : `Show all ${rows.length}`}</button>}
      </div>
      {rows && rows.length === 0 && (
        <div className="muted small">Nothing has changed yet. New orders, status changes, price and stock changes will appear here.</div>
      )}
      <div className="feed-list">
        {shown.map((c) => {
          const [icon, color] = KIND[c.kind] || KIND.order;
          return (
            <div className="feed-row" key={c._id}>
              <span className="feed-ico" style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}><Icon name={icon} size={15} /></span>
              <span className="feed-text">{c.text}</span>
              <span className="muted small feed-time">{ago(c.at)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
