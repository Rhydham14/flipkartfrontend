import { useState } from 'react';
import { api, setToken } from '../api';
import { ErrorBox, useAction } from '../components/ui.jsx';
import { HeroArt } from '../components/art.jsx';

export default function Login({ onDone }) {
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction();
  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      const { token } = await api('/auth/login', { method: 'POST', body: { password } });
      setToken(token);
      onDone();
    });
  };
  return (
    <div className="center">
      <form className="card setup" onSubmit={submit}>
        <HeroArt className="setup-art" />
        <h2>Sign in</h2>
        <label>Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus autoComplete="current-password" />
        <ErrorBox error={error} />
        <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}
