// A little picture of where each starting position puts you, for the
// new-game scenario cards: a plywood ring in somebody's yard, a hall, an
// armory, a half-full room you can barely afford, a packed arena, and a
// blueprint for the one you design yourself.
//
// Drawn in code (fully offline, CLAUDE.md), all in one 240×90 box, every one
// built from the same small ring so the step up from tier to tier reads as
// the same thing getting bigger.

import type { WorldPresetName } from '../../engine/types';

const INK = '#0a0a0d';

/** A ring seen from the front, centred on `cx`, its mat `w` wide. */
function Ring({ cx, y, w, mat, skirt, rope = '#f5f2ea', posts = '#3b3f4a' }: { cx: number; y: number; w: number; mat: string; skirt: string; rope?: string; posts?: string }) {
  const back = w * 0.78;
  const depth = w * 0.16;
  const l = cx - w / 2;
  const r = cx + w / 2;
  const bl = cx - back / 2;
  const br = cx + back / 2;
  const top = y - depth;
  return (
    <g strokeLinejoin="round">
      <polygon points={`${bl},${top} ${br},${top} ${r},${y} ${l},${y}`} fill={mat} stroke={INK} strokeWidth={1.5} />
      <rect x={l} y={y} width={w} height={w * 0.14} fill={skirt} stroke={INK} strokeWidth={1.5} />
      {[bl, br].map((x) => (
        <line key={x} x1={x} y1={top} x2={x} y2={top - w * 0.2} stroke={posts} strokeWidth={2.5} />
      ))}
      {[l, r].map((x) => (
        <line key={x} x1={x} y1={y} x2={x} y2={y - w * 0.22} stroke={posts} strokeWidth={3} />
      ))}
      {[0.35, 0.65, 0.95].map((k) => (
        <g key={k} stroke={rope} strokeWidth={1.2} opacity={0.9}>
          <line x1={bl} y1={top - w * 0.2 * k} x2={br} y2={top - w * 0.2 * k} />
          <line x1={l} y1={y - w * 0.22 * k} x2={r} y2={y - w * 0.22 * k} />
          <line x1={l} y1={y - w * 0.22 * k} x2={bl} y2={top - w * 0.2 * k} />
          <line x1={r} y1={y - w * 0.22 * k} x2={br} y2={top - w * 0.2 * k} />
        </g>
      ))}
    </g>
  );
}

/** Rows of heads, `fill` of the seats taken. */
function Seats({ y0, rows, r, gap, fill, tone }: { y0: number; rows: number; r: number; gap: number; fill: number; tone: string }) {
  const heads: [number, number][] = [];
  for (let row = 0; row < rows; row++) {
    for (let x = (row % 2) * (gap / 2) + 4; x < 240; x += gap) {
      // A fixed pattern, not a random one: which seats are taken never changes.
      if (((x * 7 + row * 13) % 100) / 100 < fill) heads.push([x, y0 + row * (r * 2.4)]);
    }
  }
  return (
    <g fill={tone}>
      {heads.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={r} />
          <ellipse cx={x} cy={y + r * 1.8} rx={r * 1.3} ry={r} />
        </g>
      ))}
    </g>
  );
}

export function ScenarioArt({ preset }: { preset: WorldPresetName }) {
  switch (preset) {
    case 'backyard':
      return (
        <svg viewBox="0 0 240 90" className="block h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <rect width={240} height={90} fill="#1b2a4a" />
          {[[20, 10], [70, 18], [150, 8], [205, 16], [110, 22]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r={1.2} fill="#fff8dc" />
          ))}
          <path d="M 0,40 C 20,18 45,24 60,40 C 70,26 95,26 104,42 L 104,52 L 0,52 Z" fill="#14301f" stroke={INK} strokeWidth={1.2} />
          <rect y={40} width={240} height={26} fill="#7a5634" stroke={INK} strokeWidth={1.2} />
          {Array.from({ length: 24 }, (_, i) => (
            <line key={i} x1={i * 10 + 5} y1={40} x2={i * 10 + 5} y2={66} stroke={INK} strokeWidth={0.8} opacity={0.6} />
          ))}
          <rect y={66} width={240} height={24} fill="#2f5a24" />
          <Ring cx={120} y={72} w={110} mat="#3a7bd5" skirt="#8b6a43" rope="#c99e5c" posts="#7a5c3a" />
        </svg>
      );
    case 'standard':
      return (
        <svg viewBox="0 0 240 90" className="block h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <rect width={240} height={90} fill="#2a3446" />
          <rect y={0} width={240} height={10} fill="#e9eef5" opacity={0.7} />
          <rect x={20} y={14} width={200} height={10} fill="#3b82f6" opacity={0.6} stroke={INK} strokeWidth={1} />
          <Seats y0={36} rows={3} r={2.6} gap={9} fill={0.7} tone="#151b26" />
          <rect y={62} width={240} height={28} fill="#c49a5c" />
          <Ring cx={120} y={74} w={120} mat="#d8dde6" skirt="#111318" />
        </svg>
      );
    case 'territoryDays':
      return (
        <svg viewBox="0 0 240 90" className="block h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <rect width={240} height={90} fill="#5a3a26" />
          {Array.from({ length: 8 }, (_, r) =>
            Array.from({ length: 13 }, (_, c) => (
              <rect key={`${r}-${c}`} x={c * 20 - (r % 2) * 10} y={r * 8} width={19} height={7} fill="#7b4a2f" stroke={INK} strokeWidth={0.4} />
            )),
          )}
          <rect x={60} y={8} width={120} height={14} fill="#f2e3c0" stroke={INK} strokeWidth={1} />
          <text x={120} y={18.5} textAnchor="middle" fontSize={8} fontWeight={900} fill="#9a1d1d" style={{ fontFamily: 'Impact, "Arial Black", sans-serif', letterSpacing: '0.12em' }}>
            SOLD OUT
          </text>
          <Seats y0={36} rows={3} r={2.6} gap={8} fill={0.95} tone="#1f140d" />
          <rect y={62} width={240} height={28} fill="#3a2a1f" />
          <Ring cx={120} y={74} w={112} mat="#e5dccb" skirt="#6b1f1f" />
        </svg>
      );
    case 'sinkOrSwim':
      return (
        <svg viewBox="0 0 240 90" className="block h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <rect width={240} height={90} fill="#1d2b44" />
          {[30, 90, 150, 210].map((x) => (
            <rect key={x} x={x - 18} y={4} width={36} height={4} fill="#e9eef5" opacity={0.8} />
          ))}
          {[30, 38, 46, 54].map((y) => (
            <rect key={y} y={y} width={240} height={4} fill="#3a4b6a" stroke={INK} strokeWidth={0.5} />
          ))}
          <Seats y0={28} rows={4} r={2.4} gap={9} fill={0.35} tone="#0d1424" />
          <rect y={62} width={240} height={28} fill="#2b3a55" />
          <Ring cx={120} y={74} w={108} mat="#cfd4dc" skirt="#141519" />
        </svg>
      );
    case 'bigMoney':
      return (
        <svg viewBox="0 0 240 90" className="block h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <defs>
            <radialGradient id="sa-gold" cx="50%" cy="80%" r="70%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#78350f" />
            </radialGradient>
          </defs>
          <rect width={240} height={90} fill="url(#sa-gold)" />
          {[40, 100, 140, 200].map((x) => (
            <polygon key={x} points={`${x - 3},0 ${x + 3},0 ${x + 30},90 ${x - 30},90`} fill="#fff7d6" opacity={0.18} />
          ))}
          <Seats y0={10} rows={7} r={2.2} gap={7} fill={1} tone="#3b1f06" />
          <rect y={64} width={240} height={26} fill="#2a1604" opacity={0.6} />
          <Ring cx={120} y={76} w={124} mat="#fff7e0" skirt="#0b0b0e" rope="#ffe08a" />
        </svg>
      );
    case 'custom':
      return (
        <svg viewBox="0 0 240 90" className="block h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <rect width={240} height={90} fill="#123a6b" />
          {Array.from({ length: 25 }, (_, i) => (
            <line key={`v${i}`} x1={i * 10} y1={0} x2={i * 10} y2={90} stroke="#7cc4ff" strokeOpacity={0.18} strokeWidth={0.6} />
          ))}
          {Array.from({ length: 10 }, (_, i) => (
            <line key={`h${i}`} x1={0} y1={i * 10} x2={240} y2={i * 10} stroke="#7cc4ff" strokeOpacity={0.18} strokeWidth={0.6} />
          ))}
          <g fill="none" stroke="#dbeafe" strokeWidth={1.4} strokeDasharray="4 3">
            <polygon points="78,36 162,36 180,62 60,62" />
            <rect x={60} y={62} width={120} height={14} />
          </g>
          <path d="M 60,82 L 180,82 M 60,79 L 60,85 M 180,79 L 180,85" stroke="#dbeafe" strokeWidth={1} />
          {/* A wrench across the corner. */}
          <g transform="translate(196 22) rotate(35)" fill="#e5e7eb" stroke={INK} strokeWidth={1}>
            <rect x={-3} y={0} width={6} height={36} rx={2} />
            <path d="M -9,-8 A 10 10 0 1 0 9,-8 L 4,-2 L -4,-2 Z" />
          </g>
        </svg>
      );
  }
}
