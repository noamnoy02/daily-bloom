/** A glass of water that fills as you drink. `fill` is 0..1. */
export function WaterGlass({ fill, size = 84 }: { fill: number; size?: number }) {
  const f = Math.max(0, Math.min(1, fill));
  // glass interior spans y=14..100 inside a 72x110 viewBox
  const top = 14;
  const bottom = 100;
  const level = bottom - (bottom - top) * f;
  const id = 'glass-clip';
  return (
    <svg
      width={size}
      height={(size * 110) / 72}
      viewBox="0 0 72 110"
      role="img"
      aria-label={`Water glass ${Math.round(f * 100)} percent full`}
    >
      <defs>
        <clipPath id={id}>
          <path d="M8 10 L64 10 L58 102 Q57 108 51 108 L21 108 Q15 108 14 102 Z" />
        </clipPath>
      </defs>
      <path d="M8 10 L64 10 L58 102 Q57 108 51 108 L21 108 Q15 108 14 102 Z" fill="var(--surface-2)" />
      <g clipPath={`url(#${id})`}>
        <rect x="0" y={level} width="72" height={110 - level} fill="var(--water)" style={{ transition: 'y 0.4s ease, height 0.4s ease' }} />
        {f > 0 && f < 1 ? (
          <path
            d={`M0 ${level} Q 12 ${level - 3} 24 ${level} T 48 ${level} T 72 ${level} V 110 H 0 Z`}
            fill="var(--water-deep)"
            opacity="0.55"
            style={{ transition: 'd 0.4s ease' }}
          />
        ) : null}
        <circle cx="22" cy={Math.min(100, level + 18)} r="3" fill="#fff" opacity="0.5" />
        <circle cx="48" cy={Math.min(100, level + 30)} r="2" fill="#fff" opacity="0.4" />
      </g>
      <path
        d="M8 10 L64 10 L58 102 Q57 108 51 108 L21 108 Q15 108 14 102 Z"
        fill="none"
        stroke="var(--berry)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M16 20 L19 92" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
      <ellipse cx="36" cy="10" rx="28" ry="4" fill="var(--rose-soft)" stroke="var(--berry)" strokeWidth="3" />
    </svg>
  );
}

/** A little notebook for the weekly screen. */
export function Notebook({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Weekly notebook">
      <rect x="12" y="6" width="42" height="52" rx="6" fill="var(--rose)" stroke="var(--berry)" strokeWidth="2.5" />
      <rect x="18" y="6" width="36" height="52" rx="5" fill="var(--surface)" stroke="var(--berry)" strokeWidth="2.5" />
      {[16, 26, 36, 46].map((y) => (
        <g key={y}>
          <circle cx="14" cy={y} r="3" fill="var(--bg)" stroke="var(--berry)" strokeWidth="2" />
        </g>
      ))}
      <path d="M26 20 H46 M26 28 H42 M26 36 H46 M26 44 H38" stroke="var(--rose)" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M26 20 l3 3 l5 -6" stroke="var(--berry)" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M44 48 c3 -6 8 -6 8 -2 c0 3 -5 6 -8 8 c-3 -2 -8 -5 -8 -8 c0 -4 5 -4 8 2z" fill="var(--berry)" />
    </svg>
  );
}

/** A small sprout for empty states. */
export function Sprout({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" role="img" aria-label="Sprout">
      <ellipse cx="28" cy="46" rx="16" ry="5" fill="var(--rose-soft)" />
      <path d="M28 46 V26" stroke="var(--berry)" strokeWidth="3" strokeLinecap="round" />
      <path d="M28 32 C20 32 14 26 14 18 C22 18 28 24 28 32 Z" fill="var(--rose)" stroke="var(--berry)" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M28 28 C36 28 42 22 42 14 C34 14 28 20 28 28 Z" fill="var(--rose)" stroke="var(--berry)" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

export function BloomMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" role="img" aria-label="Daily Bloom">
      <circle cx="14" cy="14" r="13" fill="var(--rose-soft)" />
      <path d="M14 5 C18 9 18 15 14 19 C10 15 10 9 14 5 Z" fill="var(--berry)" />
      <path d="M8 11 C13 11 16 15 16 20 C11 20 8 16 8 11 Z" fill="var(--rose)" opacity="0.9" />
      <path d="M20 11 C15 11 12 15 12 20 C17 20 20 16 20 11 Z" fill="var(--rose)" opacity="0.9" />
    </svg>
  );
}
