import { useEffect, useState } from 'react';

// Global backdrop: one fixed layer behind every page. It lives outside <App/>, so it keeps
// cross-fading through the pictures while pages and data change on top of it.
const IMAGES = ['sunrise', 'ocean', 'forest', 'aurora', 'desert', 'lilac'].map((n) => `/bg/${n}.svg`);
const EVERY_MS = 12000;

export default function Background() {
  const [i, setI] = useState(0);

  useEffect(() => {
    IMAGES.forEach((src) => { new Image().src = src; }); // preload so the fades are smooth
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % IMAGES.length), EVERY_MS);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="bg-slides" aria-hidden="true">
      {IMAGES.map((src, n) => (
        <div key={src} className={'bg-slide' + (n === i ? ' on' : '')} style={{ backgroundImage: `url(${src})` }} />
      ))}
      <div className="bg-veil" />
    </div>
  );
}
