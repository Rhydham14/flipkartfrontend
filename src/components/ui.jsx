import { useState } from 'react';
import Icon from './icons.jsx';
import { EmptyArt } from './art.jsx';

export const Stat = ({ label, value, sub, tone, icon }) => (
  <div className={'card stat ' + (tone || '')}>
    {icon && <div className="stat-ico"><Icon name={icon} size={20} /></div>}
    <div className="muted">{label}</div>
    <div className="big">{value}</div>
    {sub && <div className="muted small">{sub}</div>}
  </div>
);

export const Empty = ({ children }) => <div className="empty"><EmptyArt /><div>{children}</div></div>;

export function Json({ data }) {
  return <pre className="json">{typeof data === 'string' ? data : JSON.stringify(data, null, 2)}</pre>;
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = async (fn) => {
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run, setError };
}

export const ErrorBox = ({ error }) =>
  error ? (
    <div className="errbox">
      {error.message}
      {error.details && <Json data={error.details} />}
    </div>
  ) : null;

export function Pager({ page, limit, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="pager">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</button>
      <span>Page {page} / {pages} · {total} total</span>
      <button disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}

export const Thumb = ({ src, size = 44 }) =>
  src ? (
    <img className="thumb" src={src} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" style={{ objectFit: 'contain', borderRadius: 6, border: '1px solid var(--line)', background: '#fff', flexShrink: 0 }} />
  ) : (
    <div style={{ width: size, height: size, borderRadius: 6, background: 'var(--surface-2)', flexShrink: 0 }} />
  );
