import { useEffect, useState } from 'react';
import { AUTH_EVENT, api, getToken, setToken } from '../api';
import Login from '../pages/Login.jsx';

// Shows the login screen when the server requires a password and there is no valid session.
export default function AuthGate({ children }) {
  const [state, setState] = useState('checking'); // checking | in | out | error
  const [error, setError] = useState('');

  const check = () =>
    api('/auth/status')
      .then(({ required }) => setState(!required || getToken() ? 'in' : 'out'))
      .catch((e) => { setError(e.message); setState('error'); });

  useEffect(() => {
    check();
    const out = () => { setToken(''); setState('out'); };
    window.addEventListener(AUTH_EVENT, out);
    return () => window.removeEventListener(AUTH_EVENT, out);
  }, []);

  if (state === 'checking') return <div className="center muted">Loading…</div>;
  if (state === 'error') return <div className="center err">Cannot reach the app server: {error}</div>;
  if (state === 'out') return <Login onDone={() => setState('in')} />;
  return children;
}
