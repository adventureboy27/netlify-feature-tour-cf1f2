// The stars, after the match: big, gold, bevelled, and heavily inked like a
// Jack Kirby comic title splash, counting up a quarter at a time to exactly
// what the simulation gave the match, followed by a vintage comic caption box.

import { useEffect, useMemo, useState } from 'react';

const QUARTER_MS = 150;
const QUOTE_AFTER_MS = 450;

const R_OUT = 48;
const R_IN = 20;
const INK = '#0a0a0d';

type Pt = [number, number];
const POINTS: Pt[] = Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  const r = i % 2 === 0 ? R_OUT : R_IN;
  return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
});
const OUTLINE = POINTS.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');

const FACETS = POINTS.map((p, i) => {
  const q = POINTS[(i + 1) % 10]!;
  const mx = (p[0] + q[0]) / 2 - 50;
  const my = (p[1] + q[1]) / 2 - 50;
  const facing = Math.atan2(my, mx);
  const light = Math.atan2(-1, -1);
  const lit = 0.5 + 0.5 * Math.cos(facing - light);
  return { points: `50,50 ${p[0].toFixed(2)},${p[1].toFixed(2)} ${q[0].toFixed(2)},${q[1].toFixed(2)}`, lit };
});

function gold(t: number): string {
  const stops: [number, [number, number, number]][] = [
    [0, [168, 98, 4]],
    [0.45, [242, 178, 16]],
    [0.75, [255, 218, 56]],
    [1, [255, 248, 178]],
  ];
  for (let i = 1; i < stops.length; i++) {
    const [b, cb] = stops[i]!;
    const [a, ca] = stops[i - 1]!;
    if (t <= b) {
      const k = (t - a) / (b - a);
      const c = ca.map((v, j) => Math.round(v + (cb[j]! - v) * k));
      return `rgb(${c[0]},${c[1]},${c[2]})`;
    }
  }
  return 'rgb(255,248,178)';
}

function Star({ fill, index, popped }: { fill: number; index: number; popped: boolean }) {
  const clip = `sr-clip-${index}`;
  return (
    <svg viewBox="0 0 100 100" className={`mv-star h-full w-full overflow-visible ${popped ? 'mv-star-pop' : ''}`} aria-hidden>
      <defs>
        <clipPath id={clip}>
          <rect x={0} y={0} width={fill * 100} height={100} />
        </clipPath>
        <clipPath id={`sr-shape-${index}`}>
          <polygon points={OUTLINE} />
        </clipPath>
        <radialGradient id={`sr-gloss-${index}`} cx="34%" cy="26%" r="40%">
          <stop offset="0%" stopColor="#fffbe6" stopOpacity={0.95} />
          <stop offset="100%" stopColor="#fffbe6" stopOpacity={0} />
        </radialGradient>
      </defs>
      {/* Heavy comic ink drop shadow & recessed empty slot */}
      <polygon points={OUTLINE} transform="translate(4 5)" fill={INK} />
      <polygon points={OUTLINE} fill="#1f1a10" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      <g clipPath={`url(#${clip})`}>
        {FACETS.map((f, i) => (
          <polygon key={i} points={f.points} fill={gold(f.lit)} stroke={INK} strokeWidth={0.9} />
        ))}
        <polygon points={OUTLINE} fill="none" stroke={INK} strokeWidth={3.8} strokeLinejoin="round" />
        <polygon points={OUTLINE} fill={`url(#sr-gloss-${index})`} />
        <path d="M 36,40 Q 42,28 50,22" clipPath={`url(#sr-shape-${index})`} stroke="#fffde8" strokeWidth={2.8} strokeLinecap="round" fill="none" opacity={0.9} />
      </g>
    </svg>
  );
}

export function StarReveal({ stars, quote, onDismiss }: { stars: number; quote: string; onDismiss?: () => void }) {
  const target = Math.max(0, Math.min(5, Math.round(stars * 4) / 4));
  const still = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [shown, setShown] = useState(still ? target : 0);
  const [quoteIn, setQuoteIn] = useState(still);

  useEffect(() => {
    if (still) return;
    if (shown < target) {
      const t = window.setTimeout(() => setShown((s) => Math.min(target, s + 0.25)), QUARTER_MS);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => setQuoteIn(true), QUOTE_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [shown, target, still]);

  const fills = useMemo(() => Array.from({ length: 5 }, (_, i) => Math.max(0, Math.min(1, shown - i))), [shown]);

  return (
    <div
      data-testid="star-reveal"
      role="button"
      tabIndex={0}
      onClick={onDismiss}
      onKeyDown={(e) => (e.key === 'Escape' || e.key === 'Enter') && onDismiss?.()}
      className="mv-star-backdrop absolute inset-0 z-30 flex cursor-pointer flex-col items-center justify-center gap-6"
    >
      <div className="flex h-[min(18vw,150px)] items-center gap-[min(1.6vw,16px)]" aria-label={`${target} stars`}>
        {fills.map((fill, i) => (
          <div key={i} className="aspect-square h-full">
            <Star fill={fill} index={i} popped={fill === 1} />
          </div>
        ))}
      </div>
      {/* Classic Golden Age yellow comic caption box with heavy black border & offset ink shadow */}
      <p
        data-testid="star-quote"
        className={`max-w-[78%] border-[3px] border-[#0a0a0d] bg-[#f7e279] px-6 py-3 text-center font-serif text-[clamp(17px,2.2vw,28px)] font-bold italic leading-snug text-[#0a0a0d] transition-all duration-700 ${quoteIn ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}
        style={{ boxShadow: '6px 6px 0 #0a0a0d' }}
      >
        “{quote}”
      </p>
    </div>
  );
}
