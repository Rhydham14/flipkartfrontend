const rawBase = (import.meta.env.VITE_API_BASE_URL || '/api').trim().replace(/\/+$/, '');
const API_BASE = /^https?:\/\//i.test(rawBase) && !rawBase.endsWith('/api') ? `${rawBase}/api` : rawBase;

export const apiUrl = (path) => API_BASE + (path.startsWith('/') ? path : '/' + path);

const TOKEN_KEY = 'authToken';
export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } };
export const setToken = (t) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch {} };

// Fired when the server says the login is missing or expired, so the app can show the login screen.
export const AUTH_EVENT = 'auth-required';

// URL with the login token attached, for links that open in a new tab (labels, invoices, CSV).
export const apiLink = (path) => {
  const t = getToken();
  const url = apiUrl(path);
  return t ? url + (url.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(t) : url;
};

// fetch() against the API with the login token; use for non-JSON calls (uploads, file downloads).
export async function apiFetch(path, init = {}) {
  const t = getToken();
  const res = await fetch(apiUrl(path), {
    ...init,
    headers: { ...(init.headers || {}), ...(t ? { Authorization: 'Bearer ' + t } : {}) },
  });
  if (res.status === 401) window.dispatchEvent(new Event(AUTH_EVENT));
  return res;
}

export async function api(path, opts = {}) {
  const res = await apiFetch(path, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('text/html')) {
    throw new Error('Backend URL is not configured (API returned HTML instead of JSON). Set VITE_API_BASE_URL to your Render URL.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(data.error || `Request failed (${res.status})`);
    e.details = data.details;
    throw e;
  }
  return data;
}

export const inr = (n) => '₹' + Math.round(n || 0).toLocaleString('en-IN');
export const dt = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

// Call any Seller API path through the server (which holds the token).
export const fkCall = (method, path, body, params) =>
  api('/explorer', { method: 'POST', body: { method, path, body, params } });

