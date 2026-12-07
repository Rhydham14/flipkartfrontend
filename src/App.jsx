import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { api } from './api';
import { ago } from './labels.js';
import Icon from './components/icons.jsx';
import { SideArt } from './components/art.jsx';
import { useTheme } from './components/theme.js';
import GeminiPanel from './components/GeminiPanel.jsx';
import { BellButton, NotificationPanel, useNotifications } from './components/Notifications.jsx';
import Setup from './pages/Setup.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Orders from './pages/Orders.jsx';
import Returns from './pages/Returns.jsx';
import Products from './pages/Products.jsx';
import Reports from './pages/Reports.jsx';
import Explorer from './pages/Explorer.jsx';
import Suggestions from './pages/Suggestions.jsx';
import Verticals from './pages/Verticals.jsx';
import Predictions from './pages/Predictions.jsx';
import Traffic from './pages/Traffic.jsx';
import Tasks from './pages/Tasks.jsx';
import Settings from './pages/Settings.jsx';
import AccOverview from './pages/accounts/Overview.jsx';
import AccSales from './pages/accounts/Sales.jsx';
import AccInventory from './pages/accounts/Inventory.jsx';
import AccExpenses from './pages/accounts/Expenses.jsx';
import AccBank from './pages/accounts/Bank.jsx';
import AccPnl from './pages/accounts/ProfitLoss.jsx';
import AccInvestment from './pages/accounts/Investment.jsx';
import AccProductSku from './pages/accounts/ProductSku.jsx';

const HUB_SECTIONS = [
  ['Sell', [
    ['/', 'Home', 'home'],
    ['/tasks', 'Tasks', 'check'],
    ['/orders', 'Orders', 'orders'],
    ['/returns', 'Returns', 'returns'],
    ['/products', 'My Products', 'products'],
  ]],
  ['Grow', [
    ['/predictions', 'Order prediction', 'forecast'],
    ['/verticals', 'Verticals', 'layers'],
    ['/suggestions', 'Market check', 'ideas'],
    ['/traffic', 'Traffic', 'traffic'],
  ]],
  ['Account', [['/settings', 'Settings', 'settings']]],
];
const ACCOUNT_SECTIONS = [
  ['Books', [
    ['/accounts', 'Overview', 'home'],
    ['/accounts/sales', 'Sales', 'cart'],
    ['/accounts/inventory', 'Inventory', 'products'],
    ['/accounts/product-sku', 'Product SKU', 'link'],
    ['/accounts/expenses', 'Expenses', 'receipt'],
  ]],
  ['Money', [
    ['/accounts/bank', 'Bank', 'bank'],
    ['/accounts/pnl', 'Profit & loss', 'traffic'],
    ['/accounts/investment', 'Investment', 'rupee'],
  ]],
];
const Brand = () => (
  <div className="brand">
    <div className="brand-logo"><Icon name="bag" size={18} /></div>
    <div className="brand-text">Seller Hub Pro<small>Smart Flipkart seller suite</small></div>
  </div>
);

// On phones, tables are shown as cards; each cell needs its column name for that, taken from the table header.
function useTableLabels(ready) {
  useEffect(() => {
    if (!ready) return;
    const main = document.querySelector('main');
    if (!main) return;
    let frame = 0;
    const label = () => {
      main.querySelectorAll('table').forEach((t) => {
        const heads = [...t.querySelectorAll('thead th')].map((h) => h.textContent.trim());
        t.querySelectorAll('tbody tr').forEach((tr) =>
          [...tr.children].forEach((td, i) => {
            if (td.tagName === 'TD' && td.getAttribute('data-label') === null) td.setAttribute('data-label', heads[i] || '');
          })
        );
      });
    };
    const obs = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(label);
    });
    obs.observe(main, { childList: true, subtree: true });
    label();
    return () => { obs.disconnect(); cancelAnimationFrame(frame); };
  }, [ready]);
}

export default function App() {
  const [status, setStatus] = useState(null);
  const [sync, setSync] = useState({ busy: false, at: null, problem: false, tick: 0, changedAt: 0 });
  const [menu, setMenu] = useState(false);
  const [gem, setGem] = useState(false);
  const [taskCount, setTaskCount] = useState({ open: 0, high: 0 });
  const [theme, toggleTheme] = useTheme();
  const notif = useNotifications(!!status?.configured);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('sidebarCollapsed') === '1'; } catch { return false; }
  });
  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try { localStorage.setItem('sidebarCollapsed', c ? '0' : '1'); } catch {}
      return !c;
    });
  const { pathname } = useLocation();
  const inAccounts = pathname.startsWith('/accounts');
  const refresh = () => api('/setup/status').then(setStatus).catch((e) => setStatus({ error: e.message }));

  // The server checks Flipkart every minute and saves only what changed. This just follows along: it shows when the
  // last check happened and reloads the screens whenever the server reports that something changed.
  const poll = useCallback(async () => {
    api('/tasks/count').then(setTaskCount).catch(() => {});
    try {
      const st = await api('/sync/status');
      setSync((s) => {
        const changedAt = st.lastChangeAt ? new Date(st.lastChangeAt).getTime() : 0;
        return {
          busy: !!st.running,
          at: st.lastRunAt || null,
          problem: !!st.lastError,
          tick: changedAt && changedAt !== s.changedAt ? s.tick + 1 : s.tick,
          changedAt,
        };
      });
    } catch {
      setSync((s) => ({ ...s, problem: true }));
    }
  }, []);

  // "Refresh now": run a full check immediately.
  const runSync = useCallback(async () => {
    setSync((s) => ({ ...s, busy: true }));
    try {
      await api('/sync', { method: 'POST', body: {} });
    } catch {}
    poll();
  }, [poll]);

  useEffect(() => { refresh(); }, []);
  useEffect(() => { setMenu(false); }, [pathname]);
  useEffect(() => {
    if (!status?.configured) return;
    poll();
    const t = setInterval(poll, 15000);
    return () => clearInterval(t);
  }, [status?.configured, poll]);
  useTableLabels(!!status?.configured || inAccounts);

  if (!status) return <div className="center muted">Loading…</div>;
  if (status.error) return <div className="center err">Cannot reach the app server: {status.error}</div>;
  if (!status.configured && !inAccounts) return <Setup onDone={refresh} />;

  return (
    <div className="app">
      <header className="navbar">
        <button className="menu-btn" aria-label="Open menu" onClick={() => setMenu(true)}><Icon name="menu" /></button>
        <Link to="/" className="brand-link"><Brand /></Link>
        <nav className="modules" aria-label="Modules">
          <Link to="/" className={'mod' + (inAccounts ? '' : ' on')}>Hub</Link>
          <Link to="/accounts" className={'mod' + (inAccounts ? ' on' : '')}>Accounts</Link>
        </nav>
        <div className="nav-right">
          <BellButton n={notif} className="nav-ico" />
          <button className="nav-ico" aria-label="Toggle dark mode" title={theme === 'dark' ? 'Light mode' : 'Dark mode'} onClick={toggleTheme}><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} /></button>
        </div>
      </header>
      <div className={'shell' + (collapsed ? ' collapsed' : '')}>
      <div className={'backdrop' + (menu ? ' show' : '')} onClick={() => setMenu(false)} />
      <aside className={menu ? 'open' : ''}>
        <div className="side-head">
          <span className="side-title label">{inAccounts ? 'Accounts' : 'Hub'}</span>
          <button className="side-close" aria-label="Close menu" onClick={() => setMenu(false)}><Icon name="close" size={18} /></button>
          <button className="side-collapse" aria-label={collapsed ? 'Expand menu' : 'Collapse menu'} title={collapsed ? 'Expand menu' : 'Collapse menu'} onClick={toggleCollapsed}>
            <Icon name={collapsed ? 'chevR' : 'chevL'} size={18} />
          </button>
        </div>
        <nav>
          {(inAccounts ? ACCOUNT_SECTIONS : HUB_SECTIONS).map(([title, items]) => (
            <div key={title} style={{ display: 'contents' }}>
              <div className="nav-label">{title}</div>
              {items.map(([to, label, icon]) => (
                <NavLink key={to} to={to} end={to === '/' || to === '/accounts'} title={label}>
                  <span className="ico"><Icon name={icon} size={18} /></span><span className="label">{label}</span>{to === '/tasks' && taskCount.open > 0 && <span className={'nav-badge' + (taskCount.high ? ' hot' : '')}>{taskCount.open}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <button className="theme-btn gem-side" onClick={() => { setGem(true); setMenu(false); }} title="Ask Gemini">
          <span className="ico"><Icon name="sparkle" size={18} /></span><span className="label">Ask Gemini</span>
        </button>
        {!inAccounts && (
          <div className="sync">
            <SideArt />
            <div className="sync-text">
              <span className={'dot' + (sync.busy ? ' busy' : sync.problem ? ' bad' : '')} />
              {sync.busy ? 'Checking Flipkart…' : `Checked ${ago(sync.at)}`}
              {sync.problem && !sync.busy && <div>Some details could not be updated</div>}
            </div>
            <button onClick={runSync} disabled={sync.busy} title="Refresh now"><Icon name="refresh" size={16} /><span className="label">Refresh now</span></button>
          </div>
        )}
      </aside>
      <main>
        <Routes>
          <Route path="/" element={<Dashboard refreshKey={sync.tick} />} />
          <Route path="/tasks" element={<Tasks refreshKey={sync.tick} />} />
          <Route path="/orders" element={<Orders refreshKey={sync.tick} />} />
          <Route path="/returns" element={<Returns refreshKey={sync.tick} />} />
          <Route path="/products" element={<Products refreshKey={sync.tick} />} />
          <Route path="/verticals" element={<Verticals refreshKey={sync.tick} />} />
          <Route path="/predictions" element={<Predictions refreshKey={sync.tick} />} />
          <Route path="/suggestions" element={<Suggestions />} />
          <Route path="/traffic" element={<Traffic />} />
          <Route path="/settings" element={<Settings status={status} onChange={refresh} />} />
          <Route path="/advanced/reports" element={<Reports />} />
          <Route path="/advanced/explorer" element={<Explorer />} />
          <Route path="/accounts" element={<AccOverview />} />
          <Route path="/accounts/sales" element={<AccSales />} />
          <Route path="/accounts/inventory" element={<AccInventory />} />
          <Route path="/accounts/expenses" element={<AccExpenses />} />
          <Route path="/accounts/bank" element={<AccBank />} />
          <Route path="/accounts/pnl" element={<AccPnl />} />
          <Route path="/accounts/investment" element={<AccInvestment />} />
          <Route path="/accounts/product-sku" element={<AccProductSku />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
      </div>
      <button className="gem-fab" onClick={() => setGem(true)} aria-label="Ask Gemini" title="Ask Gemini"><Icon name="sparkle" size={22} /></button>
      <NotificationPanel n={notif} />
      <GeminiPanel open={gem} onClose={() => setGem(false)} />
    </div>
  );
}
