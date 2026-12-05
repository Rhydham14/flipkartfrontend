import { useEffect, useState } from 'react';

const KEY = 'theme';
// The app is white by default, whatever the computer's own setting is; dark mode is only on when chosen with the toggle.
const system = () => 'light';
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export function applyTheme() {
  const t = saved();
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  else document.documentElement.dataset.theme = 'light';
}

// Returns [current, toggle]. "current" is what is on screen right now.
export function useTheme() {
  const [explicit, setExplicit] = useState(saved());
  const [sys, setSys] = useState(system());
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => setSys(system());
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const current = explicit || sys;
  const toggle = () => {
    const next = current === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, next); } catch {}
    setExplicit(next);
    document.documentElement.dataset.theme = next;
  };
  return [current, toggle];
}
