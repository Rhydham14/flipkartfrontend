const rawBase = (import.meta.env.VITE_API_BASE_URL || '/api').trim().replace(/\/+$/, '');
const API_BASE = /^https?:\/\//i.test(rawBase) && !rawBase.endsWith('/api') ? `${rawBase}/api` : rawBase;

export const apiUrl = (path) => API_BASE + (path.startsWith('/') ? path : '/' + path);

export async function api(path, opts = {}) {
  const res = await fetch(apiUrl(path), {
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

