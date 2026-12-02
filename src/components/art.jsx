// Inline illustrations (no external images). Colours are fixed gradients so they look good on both themes.

export function HeroArt({ className = 'hero-art' }) {
  return (
    <svg className={className} viewBox="0 0 320 200" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="ha-a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity=".95" /><stop offset="1" stopColor="#dbe4ff" stopOpacity=".85" /></linearGradient>
        <linearGradient id="ha-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd86b" /><stop offset="1" stopColor="#ff9a3c" /></linearGradient>
        <linearGradient id="ha-c" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#7df3c9" /><stop offset="1" stopColor="#38bdf8" /></linearGradient>
      </defs>
      {/* dashboard card */}
      <rect x="22" y="34" width="188" height="128" rx="20" fill="url(#ha-a)" />
      <rect x="40" y="52" width="60" height="9" rx="4.5" fill="#6d5bf5" opacity=".7" />
      <rect x="40" y="68" width="38" height="7" rx="3.5" fill="#6d5bf5" opacity=".3" />
      <path d="M40 132c18-4 26-30 44-30s22 20 40 14 22-34 44-38 24 8 26 8" stroke="#6d5bf5" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="194" cy="78" r="7" fill="#6d5bf5" /><circle cx="194" cy="78" r="12" fill="#6d5bf5" opacity=".2" />
      {/* parcel */}
      <g transform="translate(196 78)">
        <path d="M0 26 46 6l46 20v46L46 92 0 72Z" fill="url(#ha-b)" />
        <path d="M46 6 92 26 46 46 0 26Z" fill="#fff" opacity=".35" />
        <path d="M46 46v46" stroke="#fff" strokeOpacity=".55" strokeWidth="5" />
        <path d="M23 16 69 36" stroke="#fff" strokeOpacity=".55" strokeWidth="5" />
      </g>
      {/* coin + sparkles */}
      <circle cx="268" cy="44" r="22" fill="url(#ha-c)" /><text x="268" y="52" textAnchor="middle" fontSize="22" fontWeight="800" fill="#fff">₹</text>
      <path d="M244 150l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" fill="#fff" opacity=".9" />
      <circle cx="40" cy="26" r="4" fill="#fff" opacity=".8" /><circle cx="300" cy="120" r="3.5" fill="#fff" opacity=".7" />
    </svg>
  );
}

export function EmptyArt({ size = 120 }) {
  return (
    <svg width={size} height={size * 0.8} viewBox="0 0 150 120" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="ea" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8fb0ff" /><stop offset="1" stopColor="#b48cff" /></linearGradient>
      </defs>
      <ellipse cx="75" cy="106" rx="46" ry="8" fill="#6d5bf5" opacity=".14" />
      <path d="M28 48 75 26l47 22v40l-47 20-47-20Z" fill="url(#ea)" opacity=".9" />
      <path d="M75 26l47 22-47 20-47-20Z" fill="#fff" opacity=".4" />
      <path d="M75 68v40" stroke="#fff" strokeOpacity=".6" strokeWidth="4" />
      <circle cx="116" cy="30" r="5" fill="#ffd86b" /><circle cx="30" cy="30" r="3" fill="#7df3c9" />
    </svg>
  );
}

export function SideArt() {
  return (
    <svg className="sync-art" width="86" height="64" viewBox="0 0 86 64" fill="none" aria-hidden="true">
      <circle cx="62" cy="22" r="24" fill="#6d5bf5" opacity=".18" />
      <path d="M8 52c10-2 14-16 24-16s12 10 22 7 12-18 24-20" stroke="#6d5bf5" strokeWidth="3" strokeLinecap="round" opacity=".55" />
      <circle cx="78" cy="23" r="4" fill="#6d5bf5" opacity=".7" />
    </svg>
  );
}
