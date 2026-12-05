import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import Icon from '../../components/icons.jsx';

// Fired after anything changes in Accounts (a return answered, an entry added) so every open screen reloads.
export const CHANGED = 'accounts-changed';
export const announce = () => window.dispatchEvent(new Event(CHANGED));

export const money = (n) => {
  const v = Number(n) || 0;
  return (v < 0 ? '-' : '') + '₹' + Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });
};
export const dShort = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const today = () => new Date().toISOString().slice(0, 10);

export const RANGES = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last year']];
export const rangeQuery = (days) => `from=${new Date(Date.now() - Number(days) * 864e5).toISOString().slice(0, 10)}&to=${today()}`;

export function RangeSelect({ value, onChange }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Period">
      {RANGES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
    </select>
  );
}

// Loads an API path and reloads it whenever Accounts data changes. Pass null to skip loading.
export function useLoad(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const load = useCallback(() => {
    if (!path) return Promise.resolve();
    return api(path).then((d) => { setData(d); setError(null); }).catch(setError);
  }, [path]);
  useEffect(() => {
    setData(null);
    load();
    window.addEventListener(CHANGED, load);
    return () => window.removeEventListener(CHANGED, load);
  }, [load]);
  return { data, error, reload: load };
}

export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="drawer-bg" onClick={onClose}>
      <div className="drawer" style={wide ? { width: 'min(760px, 100%)' } : undefined} onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h3 style={{ margin: 0 }}>{title}</h3>
          {onClose && (
            <button type="button" className="icon-btn ghost" aria-label="Close" title="Close" onClick={onClose}>
              <Icon name="close" size={16} />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

export const Amount = ({ v, tone }) => <span className={tone === 'auto' ? (v < 0 ? 'bad-t' : v > 0 ? 'green-t' : '') : ''}>{money(v)}</span>;

export const NotStarted = () => (
  <div className="infobox">
    Accounts are not started yet. Open <b>Accounts → Overview</b> and press <b>Start accounts</b> to begin tracking inventory, sales, expenses and your bank balance.
  </div>
);
