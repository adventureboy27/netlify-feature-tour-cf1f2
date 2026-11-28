// The building, before there is a building: the title screen's and the
// new-game setup's full-bleed backdrop. A lighting truss across the top, amber
// spots sweeping slowly off it, haze, and a crowd in silhouette along the
// bottom third with a few arms up.
//
// Drawn, not loaded (CLAUDE.md: fully offline) — one SVG, scaled to cover the
// window whatever its shape (`slice`), so there is never a black border round
// it. Every "random" detail comes from a fixed seed, so it is the same room
// every time you open the game. The spots stop under reduced motion.

import { memo, useMemo } from 'react';
import { getReducedMotionPreference } from '../reducedMotion';
import './arenaBackdrop.css';

const W = 1600;
const H = 900;
const TRUSS_Y = 70;
const LAMPS = [190, 470, 690, 910, 1130, 1410] as const;

function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
}

/** A run of truss: two chords and the zig-zag between them. */
function Truss({ x1, y1, x2, y2, depth = 22 }: { x1: number; y1: number; x2: number; y2: number; depth?: number }) {
  const horizontal = y1 === y2;
  const len = horizontal ? x2 - x1 : y2 - y1;
  const n = Math.max(2, Math.round(len / depth));
  const zig = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return horizontal
      ? `${x1 + (x2 - x1) * t},${i % 2 ? y1 + depth : y1}`
      : `${i % 2 ? x1 + depth : x1},${y1 + (y2 - y1) * t}`;
  }).join(' ');
  return (
    <g stroke="#2b2620" fill="none" strokeLinejoin="round">
      {horizontal ? (
        <>
          <line x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={5} />
          <line x1={x1} y1={y1 + depth} x2={x2} y2={y2 + depth} strokeWidth={5} />
        </>
      ) : (
        <>
          <line x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={5} />
          <line x1={x1 + depth} y1={y1} x2={x2 + depth} y2={y2} strokeWidth={5} />
        </>
      )}
      <polyline points={zig} strokeWidth={2.5} />
    </g>
  );
}

/** The crowd: rows of heads and shoulders, darker toward the camera, some with arms up. */
function Crowd({ seed }: { seed: number }) {
  const rows = useMemo(() => {
    const rnd = seeded(seed);
    const spec = [
      { y: 640, r: 13, gap: 30, tone: '#1c1712' },
      { y: 700, r: 17, gap: 38, tone: '#15110d' },
      { y: 770, r: 22, gap: 48, tone: '#0f0c09' },
      { y: 850, r: 28, gap: 60, tone: '#0a0806' },
    ];
    return spec.map((row, k) => {
      const people: { x: number; y: number; arms: 0 | 1 | 2; tilt: number }[] = [];
      for (let x = -20 + rnd() * row.gap; x < W + 20; x += row.gap * (0.8 + rnd() * 0.4)) {
        const pick = rnd();
        people.push({ x, y: row.y + (rnd() - 0.5) * 8, arms: pick < 0.12 ? 2 : pick < 0.22 ? 1 : 0, tilt: (rnd() - 0.5) * 0.6 });
      }
      return { ...row, k, people };
    });
  }, [seed]);
  return (
    <g>
      {rows.map((row) => (
        <g key={row.k} className={`ab-crowd ab-crowd-${row.k}`} fill={row.tone} stroke={row.tone}>
          {row.people.map((p, i) => {
            const r = row.r;
            return (
              <g key={i}>
                {p.arms > 0 && (
                  <path
                    d={
                      p.arms === 2
                        ? `M ${p.x - r * 1.1},${p.y + r * 1.4} L ${p.x - r * 1.7 + p.tilt * r},${p.y - r * 1.7} M ${p.x + r * 1.1},${p.y + r * 1.4} L ${p.x + r * 1.7 + p.tilt * r},${p.y - r * 1.7}`
                        : `M ${p.x + r * 1.1},${p.y + r * 1.4} L ${p.x + r * 1.6 + p.tilt * r},${p.y - r * 1.8}`
                    }
                    strokeWidth={r * 0.55}
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
                <ellipse cx={p.x} cy={p.y + r * 2.2} rx={r * 1.5} ry={r * 1.4} stroke="none" />
                <circle cx={p.x} cy={p.y} r={r} stroke="none" />
                {/* The spots catch the tops of the heads in the back rows. */}
                {row.k < 2 && (
                  <path d={`M ${p.x - r * 0.7},${p.y - r * 0.5} A ${r} ${r} 0 0 1 ${p.x + r * 0.6},${p.y - r * 0.7}`} stroke="#8a5a1c" strokeOpacity={0.35} strokeWidth={1.4} fill="none" />
                )}
              </g>
            );
          })}
        </g>
      ))}
    </g>
  );
}

export const ArenaBackdrop = memo(function ArenaBackdrop({ dim = false }: { dim?: boolean }) {
  const still = getReducedMotionPreference();
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="h-full w-full">
        <defs>
          <radialGradient id="ab-room" cx="50%" cy="30%" r="80%">
            <stop offset="0%" stopColor="#3a2508" />
            <stop offset="45%" stopColor="#140d06" />
            <stop offset="100%" stopColor="#050403" />
          </radialGradient>
          <linearGradient id="ab-beam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffd27a" stopOpacity={0.55} />
            <stop offset="60%" stopColor="#f59e0b" stopOpacity={0.12} />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity={0} />
          </linearGradient>
          <radialGradient id="ab-haze" cx="50%" cy="45%" r="50%">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.22} />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity={0} />
          </radialGradient>
          <linearGradient id="ab-floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#000" stopOpacity={0} />
            <stop offset="100%" stopColor="#000" stopOpacity={0.85} />
          </linearGradient>
        </defs>

        <rect width={W} height={H} fill="url(#ab-room)" />
        <ellipse cx={W / 2} cy={420} rx={760} ry={360} fill="url(#ab-haze)" />

        {/* The rig: a truss across the top and a tower down each side. */}
        <Truss x1={0} y1={TRUSS_Y} x2={W} y2={TRUSS_Y} />
        <Truss x1={360} y1={TRUSS_Y} x2={360} y2={640} />
        <Truss x1={1218} y1={TRUSS_Y} x2={1218} y2={640} />

        {/* The spots, each sweeping on its own clock. */}
        {LAMPS.map((x, i) => (
          <g key={x}>
            <polygon
              className={still ? undefined : 'ab-beam'}
              points={`${x - 14},${TRUSS_Y + 30} ${x + 14},${TRUSS_Y + 30} ${x + 260},${H} ${x - 260},${H}`}
              fill="url(#ab-beam)"
              style={{
                transformOrigin: `${x}px ${TRUSS_Y + 30}px`,
                animationDuration: `${7 + (i % 3) * 2.5}s`,
                animationDelay: `${-i * 1.7}s`,
                ['--ab-swing' as string]: `${i < 3 ? 9 : -9}deg`,
              }}
            />
            <rect x={x - 18} y={TRUSS_Y + 8} width={36} height={22} rx={4} fill="#1d1a16" stroke="#3a332a" strokeWidth={2} />
            <circle cx={x} cy={TRUSS_Y + 30} r={11} fill="#fff1c9" />
            <circle cx={x} cy={TRUSS_Y + 30} r={22} fill="#ffd27a" opacity={0.25} />
          </g>
        ))}

        <Crowd seed={7} />
        <rect y={560} width={W} height={H - 560} fill="url(#ab-floor)" />
      </svg>
      {dim && <div className="absolute inset-0 bg-neutral-950/55" />}
    </div>
  );
});
