import { useState } from 'react';
import { api } from '../api';
import { ErrorBox, useAction } from '../components/ui.jsx';
import { HeroArt } from '../components/art.jsx';

export default function Setup({ onDone }) {
  const [appId, setAppId] = useState('');
  const [appSecret, setAppSecret] = useState('');
  const { busy, error, run } = useAction();
  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      await api('/setup', { method: 'POST', body: { appId, appSecret } });
      onDone();
    });
  };
  return (
    <div className="center">
      <form className="card setup" onSubmit={submit}>
        <HeroArt className="setup-art" />
        <h2>Connect your Flipkart Seller account</h2>
        <p className="muted">
          One-time setup. Enter the Application ID and Secret from Seller Hub (API Access). They are verified against
          Flipkart, then stored encrypted in your database. No login is needed afterwards.
        </p>
        <label>Application ID</label>
        <input value={appId} onChange={(e) => setAppId(e.target.value)} required autoComplete="off" />
        <label>Application Secret</label>
        <input type="password" value={appSecret} onChange={(e) => setAppSecret(e.target.value)} required autoComplete="off" />
        <ErrorBox error={error} />
        <button className="primary" disabled={busy}>{busy ? 'Verifying with Flipkart…' : 'Verify & save'}</button>
      </form>
    </div>
  );
}
