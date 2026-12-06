import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, dt } from '../api';
import { GEMINI_KEY_URL } from '../config.js';
import { ErrorBox, useAction } from '../components/ui.jsx';
import { showOsNotification } from '../components/Notifications.jsx';

function GeminiSettings() {
  const [st, setSt] = useState(null);
  const [key, setKey] = useState('');
  const [msg, setMsg] = useState(null);
  const a = useAction();
  const load = () => api('/gemini/status').then(setSt).catch(() => setSt({ configured: false, textModels: [], imageModels: [] }));
  useEffect(() => { load(); }, []);

  const save = () =>
    a.run(async () => {
      setMsg(null);
      const r = await api('/gemini/key', { method: 'POST', body: { apiKey: key } });
      setKey('');
      setMsg(`Connected. Using ${r.textModel || 'a text model'} for chat and ${r.imageModel || 'no image model found'} for images.`);
      load();
    });
  const pick = (field, value) =>
    a.run(async () => { await api('/gemini/models', { method: 'POST', body: { [field]: value } }); load(); });
  const remove = () =>
    confirm('Remove your Gemini key? Ask Gemini and image creation will stop working until you add one again.') &&
    a.run(async () => { await api('/gemini/key', { method: 'DELETE' }); setMsg(null); load(); });

  return (
    <div className="card">
      <h3>Gemini AI (free)</h3>
      <p className="muted">
        Lets you ask Gemini anything and create images from the ✨ button. Get a free key at{' '}
        <a href={GEMINI_KEY_URL} target="_blank" rel="noreferrer">Google AI Studio</a>, then paste it here. It is stored encrypted and never shown again.
      </p>
      <ErrorBox error={a.error} />
      {msg && <div className="okbox">{msg}</div>}
      {st?.configured ? (
        <>
          <p><span className="tag ok">Connected</span></p>
          <label>Model for chat</label>
          <select value={st.textModel || ''} onChange={(e) => pick('textModel', e.target.value)} disabled={a.busy}>
            {st.textModels.map((m) => <option key={m}>{m}</option>)}
          </select>
          <label>Model for images</label>
          <select value={st.imageModel || ''} onChange={(e) => pick('imageModel', e.target.value)} disabled={a.busy || !st.imageModels.length}>
            {st.imageModels.length ? st.imageModels.map((m) => <option key={m}>{m}</option>) : <option>No image model available for this key</option>}
          </select>
          <p className="muted small">If a model is not free or its limit is used up, the app tries another automatically. You can also choose one here.</p>
          <div className="row">
            <button className="danger" disabled={a.busy} onClick={remove}>Remove key</button>
          </div>
        </>
      ) : (
        <>
          <label>Gemini API key</label>
          <input type="password" autoComplete="off" placeholder="Paste your key (starts with AIza…)" value={key} onChange={(e) => setKey(e.target.value)} />
          <button className="primary" disabled={a.busy || key.trim().length < 20} onClick={save}>{a.busy ? 'Checking with Google…' : 'Save & check key'}</button>
        </>
      )}
    </div>
  );
}

function DeviceNotifications() {
  const [perm, setPerm] = useState(() => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission));
  const [msg, setMsg] = useState('');
  const a = useAction();

  const enable = async () => {
    if (typeof Notification === 'undefined') return;
    const res = await Notification.requestPermission();
    setPerm(res);
    if (res === 'granted') {
      showOsNotification('Seller Hub Pro', 'Desktop alerts are now enabled for orders and QC-passed listings.', 'test-enable');
      setMsg('Desktop alerts enabled.');
    }
  };

  const test = () =>
    a.run(async () => {
      setMsg('');
      if (perm === 'granted') {
        showOsNotification('Seller Hub Pro — Test alert', 'Device alerts are working for orders, sales, and active listings.', 'test-' + Date.now());
      }
      const r = await api('/notifications/test-push', { method: 'POST' });
      setMsg(
        r.devices > 0
          ? `Sent test notification (${r.devices} mobile device${r.devices === 1 ? '' : 's'}).`
          : perm === 'granted'
          ? 'Sent desktop notification. Open the mobile app once to register mobile push alerts.'
          : 'Enable desktop alerts or open the mobile app to register a device.'
      );
    });

  return (
    <div className="card">
      <h3>Device Notifications</h3>
      <p className="muted">
        Receive OS-level alerts on your desktop and mobile devices when new orders arrive, sales sync, or a Flipkart listing passes QC and goes active.
      </p>
      <ErrorBox error={a.error} />
      {msg && <div className="okbox">{msg}</div>}
      <div className="row">
        {perm === 'default' && <button className="primary" onClick={enable}>Turn on desktop alerts</button>}
        {perm === 'granted' && <span className="tag ok">Desktop alerts on</span>}
        {perm === 'denied' && <span className="tag late">Blocked in browser settings</span>}
        <button disabled={a.busy} onClick={test}>{a.busy ? 'Sending…' : 'Send test notification'}</button>
      </div>
    </div>
  );
}

export default function Settings({ status, onChange }) {
  const [logs, setLogs] = useState([]);
  const { busy, error, run } = useAction();
  useEffect(() => { api('/logs').then(setLogs).catch(() => {}); }, []);
  const disconnect = () =>
    confirm('Remove your saved Flipkart keys? You will be asked to enter them again.') &&
    run(async () => {
      await api('/setup', { method: 'DELETE' });
      onChange();
    });
  return (
    <>
      <h2>Settings</h2>
      <div className="card">
        <p>Connected to Flipkart with Application ID: <b>{status.appId}</b></p>
        <p className="muted">Your connection renews itself automatically. Nothing to do here.</p>
        <ErrorBox error={error} />
        <button className="danger" disabled={busy} onClick={disconnect}>Use different Flipkart keys</button>
      </div>
      <DeviceNotifications />
      <GeminiSettings />
      <details className="card">
        <summary>Advanced tools (for developers)</summary>
        <p><Link to="/advanced/reports">Reports</Link> · <Link to="/advanced/explorer">API Explorer</Link></p>
        <table>
          <thead><tr><th>Time</th><th>Request</th><th>Result</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l._id}><td>{dt(l.createdAt)}</td><td className="mono">{l.method} {l.path}</td><td className={l.status >= 400 ? 'err' : ''}>{l.status}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
