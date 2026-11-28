// A championship belt, drawn for the title it is.
//
// The game stores a strap and a plate colour for every title and a tier and
// a division, and for a long time the only belt ever drawn was one gold
// rectangle on a brown strap. This draws each title its own: the colours it
// was given, a main plate shaped by what kind of title it is, and an emblem,
// jewels and side plates seeded from the title itself — so two secondary
// titles in the same company are still two different belts, and the same
// belt is the same belt every time it is seen.
//
// Inked like a 1960s comic book: heavy black contours, halftone dot shading.
//
// A belt the booker designed (Title.design, the belt designer) overrides any
// of that — plate shape, emblem, side plates, jewels, strap — and can add the
// wild parts: an oversized novelty plate, a spinner, a neon edge. A belt
// nobody designed draws exactly as it always has.

import { useId } from 'react';
import type { BeltDesign, BeltEmblem, BeltPlateShape, BeltStrap, Title } from '../../engine/types';
import './belt.css';

export type BeltLook = Pick<Title, 'id' | 'tier' | 'division' | 'colorway' | 'design'> & { name?: string };

/**
 * Not everything a company puts on the line is a belt. A title can be
 * called a Cup, a Crown, a Trophy, a Gold Medal, a Ring or a Briefcase, and
 * the interpromotional tournament is fought for the Iron Crown — and none
 * of those should be drawn as a strap with a plate on it.
 */
export type PrizeKind = 'belt' | 'cup' | 'trophy' | 'crown' | 'medal' | 'ring' | 'case';
export function prizeKind(look: BeltLook | undefined): PrizeKind {
  const name = (look?.name ?? '').toLowerCase();
  if (/\bcrown\b/.test(name)) return 'crown';
  if (/\bcup\b/.test(name)) return 'cup';
  if (/\btrophy\b/.test(name)) return 'trophy';
  if (/\bmedal\b/.test(name)) return 'medal';
  if (/\bring\b/.test(name)) return 'ring';
  if (/\bbriefcase\b/.test(name)) return 'case';
  return 'belt';
}

/** The Iron Crown: not a title in the books, so it has no record to draw from. */
export const IRON_CROWN: BeltLook = { id: 'iron-crown', name: 'The Iron Crown', tier: 'world', division: 'open', colorway: { strap: '#2a2d33', plate: '#aab2bf' } };

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const INK = '#0a0a0d';
const JEWELS = ['#e02434', '#1f78e0', '#1ab364', '#8644e0', '#fffdf5'] as const;
const DEFAULT: BeltLook = { id: 'belt', tier: 'world', division: 'open', colorway: { strap: '#3a2214', plate: '#ffd026' } };

/** The main plate's outline, by the kind of title. All centred on (60,20). */
function plate(tier: Title['tier']): string {
  switch (tier) {
    case 'world':
      // The big one: a tall shield with a crowned top and a pointed foot.
      return 'M 38,6 L 46,2 L 53,5 L 60,0 L 67,5 L 74,2 L 82,6 L 84,22 Q 80,34 60,40 Q 40,34 36,22 Z';
    case 'tag':
    case 'trios':
      // Two round plates joined: a belt made in pairs.
      return 'M 60,9 A 13,13 0 1 0 60,31 A 13,13 0 1 0 60,9 Z';
    case 'hardcore':
      // Cut from scrap: an eight-sided slab.
      return 'M 44,4 L 76,4 L 84,12 L 84,28 L 76,36 L 44,36 L 36,28 L 36,12 Z';
    case 'television':
      // A screen.
      return 'M 40,6 Q 60,2 80,6 Q 84,20 80,34 Q 60,38 40,34 Q 36,20 40,6 Z';
    case 'cruiserweight':
      // Winged: wide and swept.
      return 'M 32,14 L 46,8 L 60,3 L 74,8 L 88,14 L 80,22 L 86,28 L 72,30 L 60,37 L 48,30 L 34,28 L 40,22 Z';
    case 'secondary':
      return 'M 60,3 Q 84,3 84,20 Q 84,37 60,37 Q 36,37 36,20 Q 36,3 60,3 Z';
    default:
      return 'M 44,5 L 76,5 Q 82,5 82,11 L 82,29 Q 82,35 76,35 L 44,35 Q 38,35 38,29 L 38,11 Q 38,5 44,5 Z';
  }
}

const SEEDED_EMBLEMS = ['star', 'globe', 'crown', 'eagle', 'diamond'] as const;

function Emblem({ kind, ink }: { kind: Exclude<BeltEmblem, 'auto'>; ink: string }) {
  switch (kind) {
    case 'star':
      return <path d="M 60,11 L 62.6,17.2 L 69.4,17.8 L 64.2,22.2 L 65.8,28.8 L 60,25.2 L 54.2,28.8 L 55.8,22.2 L 50.6,17.8 L 57.4,17.2 Z" fill={ink} />;
    case 'globe':
      return (
        <g fill="none" stroke={ink} strokeWidth={1.6}>
          <circle cx={60} cy={20} r={8.5} />
          <ellipse cx={60} cy={20} rx={3.6} ry={8.5} />
          <path d="M 51.5,20 L 68.5,20 M 53,15 L 67,15 M 53,25 L 67,25" />
        </g>
      );
    case 'crown':
      return <path d="M 51,26 L 50,15 L 55,20 L 60,12 L 65,20 L 70,15 L 69,26 Z M 51,27.5 L 69,27.5 L 69,29.5 L 51,29.5 Z" fill={ink} />;
    case 'eagle':
      return <path d="M 60,13 L 62,17 L 72,14 L 67,20 L 71,22 L 64,23 L 62,29 L 60,25 L 58,29 L 56,23 L 49,22 L 53,20 L 48,14 L 58,17 Z" fill={ink} />;
    case 'diamond':
      return <path d="M 60,11 L 68,20 L 60,29 L 52,20 Z M 56,20 L 60,15.5 L 64,20 L 60,24.5 Z" fill={ink} fillRule="evenodd" />;
    case 'skull':
      return (
        <g fill={ink}>
          <path d="M 53,19 Q 53,11 60,11 Q 67,11 67,19 Q 67,23 64,24 L 64,28 L 56,28 L 56,24 Q 53,23 53,19 Z" />
          <circle cx={57.3} cy={18.5} r={1.9} fill="#fff" opacity={0.85} />
          <circle cx={62.7} cy={18.5} r={1.9} fill="#fff" opacity={0.85} />
        </g>
      );
    case 'bolt':
      return <path d="M 62,10 L 54,21 L 59,21 L 56,30 L 66,18 L 61,18 L 64,10 Z" fill={ink} />;
    case 'flame':
      return <path d="M 60,10 C 63,14 67,16 66,21 C 68,19 69,22 69,24 C 69,28 65,30 60,30 C 55,30 51,28 51,24 C 51,21 53,19 55,20 C 54,16 58,14 60,10 Z" fill={ink} />;
    case 'none':
      return null;
  }
}

/** The plate a tier gets when nobody picked one. */
function tierPlate(tier: Title['tier']): Exclude<BeltPlateShape, 'tier'> {
  switch (tier) {
    case 'world':
      return 'shield';
    case 'tag':
    case 'trios':
      return 'twin';
    case 'hardcore':
      return 'octagon';
    case 'television':
      return 'screen';
    case 'cruiserweight':
      return 'wings';
    case 'secondary':
      return 'oval';
    default:
      return 'classic';
  }
}

/** Outline paths for every single plate, centred on (60,20). The tier shapes are the old ones, unchanged. */
const PLATE_PATH: Record<Exclude<BeltPlateShape, 'tier' | 'twin'>, string> = {
  shield: plate('world'),
  octagon: plate('hardcore'),
  screen: plate('television'),
  wings: plate('cruiserweight'),
  oval: plate('secondary'),
  classic: plate('tertiary'),
  hubcap: 'M 60,1 A 19,19 0 1 0 60,39 A 19,19 0 1 0 60,1 Z',
  skull: 'M 44,17 Q 44,0 60,0 Q 76,0 76,17 Q 76,26 69,29 L 69,38 L 51,38 L 51,29 Q 44,26 44,17 Z',
  bolt: 'M 66,0 L 42,23 L 56,23 L 50,40 L 78,14 L 64,14 L 72,0 Z',
  flame: 'M 60,0 C 67,8 75,11 73,21 C 79,17 81,23 81,27 C 81,35 72,40 60,40 C 48,40 39,35 39,27 C 39,21 43,17 47,19 C 45,10 55,8 60,0 Z',
  bigStar: 'M 60,-1 L 65.2,13.5 L 80.5,14 L 68.4,23.4 L 72.7,38.2 L 60,29.5 L 47.3,38.2 L 51.6,23.4 L 39.5,14 L 54.8,13.5 Z',
  grille: 'M 38,8 Q 38,4 44,4 L 76,4 Q 82,4 82,8 L 84,32 Q 84,36 78,36 L 42,36 Q 36,36 36,32 Z',
  licensePlate: 'M 37,9 Q 37,7 39,7 L 81,7 Q 83,7 83,9 L 83,31 Q 83,33 81,33 L 39,33 Q 37,33 37,31 Z',
};

/** Novelty plates carry their own decoration, so "auto" puts nothing else on them. */
const DECORATED: ReadonlySet<BeltPlateShape> = new Set(['skull', 'bolt', 'flame', 'grille', 'licensePlate']);

/** The strap, in whatever it is made of. `pat` prefixes this belt's own pattern ids. */
function Strap({ kind, strap, metal, pat }: { kind: BeltStrap; strap: string; metal: string; pat: string }) {
  const outline = 'M 2,14 Q 20,10 40,10 L 80,10 Q 100,10 118,14 L 118,26 Q 100,30 80,30 L 40,30 Q 20,30 2,26 Z';
  const light = parseInt(strap.slice(1, 3), 16) + parseInt(strap.slice(3, 5), 16) + parseInt(strap.slice(5, 7), 16) > 420;
  switch (kind) {
    case 'chain':
      // Steel links, end to end — no strap under them at all.
      return (
        <g>
          {Array.from({ length: 15 }, (_, i) => {
            const x = 6 + i * 7.7;
            const flat = i % 2 === 0;
            return (
              <g key={i}>
                <ellipse cx={x} cy={20} rx={flat ? 5 : 4} ry={flat ? 3.4 : 2} fill="none" stroke={INK} strokeWidth={3.4} />
                <ellipse cx={x} cy={20} rx={flat ? 5 : 4} ry={flat ? 3.4 : 2} fill="none" stroke={strap} strokeWidth={1.9} />
              </g>
            );
          })}
        </g>
      );
    case 'snakeskin':
      return (
        <g>
          <defs>
            <pattern id={`${pat}-scales`} width={4} height={3} patternUnits="userSpaceOnUse">
              <path d="M 0,3 Q 2,0 4,3" fill="none" stroke={light ? '#000' : '#fff'} strokeOpacity={0.35} strokeWidth={0.6} />
            </pattern>
          </defs>
          <path d={outline} fill={strap} stroke={INK} strokeWidth={2} />
          <path d={outline} fill={`url(#${pat}-scales)`} />
          <path d="M 2,20 Q 30,17 60,20 T 118,20" stroke={light ? '#000' : '#fff'} strokeOpacity={0.18} strokeWidth={5} fill="none" />
        </g>
      );
    case 'barbed':
      // Two strands of wire twisted along a dark strap, barbs every few inches.
      return (
        <g>
          <path d={outline} fill={strap} stroke={INK} strokeWidth={2} />
          <path d="M 2,17 Q 6,23 10,17 T 18,17 T 26,17 T 34,17 T 42,17 T 50,17 T 58,17 T 66,17 T 74,17 T 82,17 T 90,17 T 98,17 T 106,17 T 114,17 T 118,18" fill="none" stroke="#9ca3af" strokeWidth={1.1} />
          <path d="M 2,23 Q 6,17 10,23 T 18,23 T 26,23 T 34,23 T 42,23 T 50,23 T 58,23 T 66,23 T 74,23 T 82,23 T 90,23 T 98,23 T 106,23 T 114,23 T 118,22" fill="none" stroke="#cbd5e1" strokeWidth={1.1} />
          {Array.from({ length: 14 }, (_, i) => {
            const x = 6 + i * 8.2;
            return <path key={i} d={`M ${x - 2},${18} L ${x + 2},${22} M ${x + 2},${18} L ${x - 2},${22}`} stroke="#e5e7eb" strokeWidth={0.9} />;
          })}
        </g>
      );
    case 'tape':
      // Strips of duct tape, overlapping, the ends torn.
      return (
        <g>
          {[0, 1, 2, 3].map((i) => {
            const x0 = 1 + i * 29.5;
            const tear = (k: number) => (k % 2 ? 1.6 : -1.2);
            const d = `M ${x0},11.5 L ${x0 + 32},${11 + tear(i)} L ${x0 + 31},14 L ${x0 + 33},17 L ${x0 + 31},20 L ${x0 + 33},23 L ${x0 + 32},${29 - tear(i)} L ${x0},28.5 Z`;
            return <path key={i} d={d} fill={strap} stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />;
          })}
          <path d="M 4,14 L 116,14" stroke="#fff" strokeOpacity={0.3} strokeWidth={1.2} />
        </g>
      );
    case 'rope':
      return (
        <g>
          <path d="M 2,20 L 118,20" stroke={INK} strokeWidth={15} strokeLinecap="round" />
          <path d="M 2,20 L 118,20" stroke={strap} strokeWidth={12} strokeLinecap="round" />
          {Array.from({ length: 29 }, (_, i) => (
            <path key={i} d={`M ${3 + i * 4},14.5 L ${7 + i * 4},25.5`} stroke={INK} strokeOpacity={0.45} strokeWidth={1.3} />
          ))}
        </g>
      );
    case 'denim':
      return (
        <g>
          <defs>
            <pattern id={`${pat}-twill`} width={2.5} height={2.5} patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <line x1={0} y1={0} x2={0} y2={2.5} stroke="#fff" strokeOpacity={0.18} strokeWidth={0.8} />
            </pattern>
          </defs>
          <path d={outline} fill={strap} stroke={INK} strokeWidth={2} />
          <path d={outline} fill={`url(#${pat}-twill)`} />
          <path d="M 4,15.5 Q 20,12 40,12 L 80,12 Q 100,12 116,15.5 M 4,24.5 Q 20,28 40,28 L 80,28 Q 100,28 116,24.5" stroke="#e0a040" strokeWidth={0.8} strokeDasharray="1.6 1.4" fill="none" />
          {[16, 104].map((x) => (
            <circle key={x} cx={x} cy={20} r={1.4} fill="#c9a227" stroke={INK} strokeWidth={0.5} />
          ))}
        </g>
      );
    case 'leather':
    default: {
      // Leather, stitched along both edges, snaps at the ends.
      const stitch = light ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.4)';
      return (
        <g>
          <path d={outline} fill={strap} stroke={INK} strokeWidth={2} />
          <path d="M 4,15.5 Q 20,12 40,12 L 80,12 Q 100,12 116,15.5 M 4,24.5 Q 20,28 40,28 L 80,28 Q 100,28 116,24.5" stroke={stitch} strokeWidth={0.8} strokeDasharray="1.6 1.4" fill="none" />
          {[5.5, 9, 111, 114.5].map((x) => (
            <circle key={x} cx={x} cy={20} r={1.2} fill={metal} stroke={INK} strokeWidth={0.6} />
          ))}
        </g>
      );
    }
  }
}

/** The decoration a novelty plate carries of its own. */
function PlateDetail({ shape, metal }: { shape: BeltPlateShape; metal: string }) {
  switch (shape) {
    case 'hubcap':
      return (
        <g stroke={INK} strokeWidth={1.1} fill="none">
          <circle cx={60} cy={20} r={14} />
          {Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2;
            return <line key={i} x1={60 + Math.cos(a) * 5} y1={20 + Math.sin(a) * 5} x2={60 + Math.cos(a) * 14} y2={20 + Math.sin(a) * 14} />;
          })}
          <circle cx={60} cy={20} r={5} fill={metal} />
        </g>
      );
    case 'skull':
      return (
        <g fill={INK}>
          <ellipse cx={53.5} cy={17} rx={4.2} ry={4.8} />
          <ellipse cx={66.5} cy={17} rx={4.2} ry={4.8} />
          <path d="M 60,22 L 57.5,26.5 L 62.5,26.5 Z" />
          <path d="M 54,32 L 54,38 M 58,32 L 58,38 M 62,32 L 62,38 M 66,32 L 66,38" stroke={INK} strokeWidth={1.2} />
        </g>
      );
    case 'grille':
      return (
        <g>
          {Array.from({ length: 9 }, (_, i) => (
            <rect key={i} x={41 + i * 4.4} y={9} width={2.6} height={22} rx={1} fill={INK} opacity={0.75} />
          ))}
          <circle cx={60} cy={20} r={5.2} fill={metal} stroke={INK} strokeWidth={1.2} />
          <path d="M 57,20 L 63,20 M 60,17 L 60,23" stroke={INK} strokeWidth={1.2} />
        </g>
      );
    case 'licensePlate':
      return (
        <g>
          {[[41, 11], [79, 11], [41, 29], [79, 29]].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r={1.2} fill={INK} />
          ))}
          <text x={60} y={25.5} textAnchor="middle" fontSize={11} fontWeight={900} fill={INK} style={{ fontFamily: '"Courier New", monospace', letterSpacing: '0.05em' }}>
            CHAMP
          </text>
          <text x={60} y={12.6} textAnchor="middle" fontSize={3.6} fontWeight={700} fill={INK} opacity={0.7} style={{ fontFamily: 'Arial, sans-serif', letterSpacing: '0.2em' }}>
            ★ UNDISPUTED ★
          </text>
        </g>
      );
    case 'bolt':
    case 'flame':
    case 'bigStar':
      return null;
    default:
      return null;
  }
}

/** Where on a figure a belt goes. One round the waist; a second and third go over the shoulders. */
export type BeltPlace = 'overhead' | 'waist' | 'shoulder' | 'otherShoulder' | 'display';
const PLACES: Record<BeltPlace, React.CSSProperties> = {
  // Held over the head, a little smaller and lower than the belt round the waist,
  // so it sits in the picture rather than through the big screen above.
  overhead: { left: '18%', top: '0.5%', width: '64%' },
  waist: { left: '22%', top: '51.5%', width: '56%' },
  shoulder: { left: '8%', top: '21%', width: '46%', transform: 'rotate(62deg)' },
  otherShoulder: { left: '46%', top: '21%', width: '46%', transform: 'rotate(-62deg)' },
  // On its own, filling its box: the belt in a menu rather than on a body.
  display: { left: 0, top: 0, width: '100%' },
};
/** Where the n-th belt somebody is carrying goes, given whether the first is being held up. */
export const placeOf = (n: number, raised: boolean): BeltPlace => (raised ? (['overhead', 'waist', 'shoulder', 'otherShoulder'] as const) : (['waist', 'shoulder', 'otherShoulder'] as const))[n] ?? 'otherShoulder';

/**
 * Where a prize that is not a belt goes. A crown is worn and a medal hangs
 * round the neck whatever is happening; a cup, a trophy, a ring or a
 * briefcase is carried at the side, and held up by whoever has just won it.
 */
const WORN: Record<Exclude<PrizeKind, 'belt'>, { carried: React.CSSProperties | null; raised: React.CSSProperties }> = {
  crown: { carried: { left: '35%', top: '2.6%', width: '30%' }, raised: { left: '35%', top: '2.6%', width: '30%' } },
  medal: { carried: { left: '39%', top: '16.5%', width: '22%' }, raised: { left: '39%', top: '16.5%', width: '22%' } },
  cup: { carried: { left: '70%', top: '37%', width: '30%' }, raised: { left: '32%', top: '-15%', width: '36%' } },
  trophy: { carried: { left: '70%', top: '35%', width: '28%' }, raised: { left: '34%', top: '-17%', width: '32%' } },
  case: { carried: { left: '68%', top: '50%', width: '34%' }, raised: { left: '30%', top: '-9%', width: '40%' } },
  ring: { carried: null, raised: { left: '41%', top: '-8%', width: '18%' } },
};

function PrizeArt({ kind, metal, jewel }: { kind: Exclude<PrizeKind, 'belt'>; metal: string; jewel: string }) {
  const line = { stroke: INK, strokeWidth: 2.2, strokeLinejoin: 'round' as const };
  switch (kind) {
    case 'crown':
      return (
        <svg viewBox="0 0 60 36" className="block w-full" aria-hidden>
          <path d="M 6,30 L 3,8 L 16,19 L 22,4 L 30,17 L 38,4 L 44,19 L 57,8 L 54,30 Z" fill={metal} {...line} />
          <rect x={6} y={27} width={48} height={7} rx={2} fill={metal} {...line} />
          {[3, 22, 38, 57].map((x, i) => <circle key={x} cx={x} cy={i === 0 || i === 3 ? 8 : 4} r={2.8} fill={jewel} stroke={INK} strokeWidth={1.2} />)}
          {[16, 30, 44].map((x) => <circle key={x} cx={x} cy={30.5} r={2.2} fill={jewel} stroke={INK} strokeWidth={0.8} />)}
          <path d="M 9,29 L 20,29 L 14,12 Z" fill="#fff" opacity={0.28} />
        </svg>
      );
    case 'medal':
      return (
        <svg viewBox="0 0 40 60" className="block w-full" aria-hidden>
          <path d="M 4,0 L 20,34 L 36,0 L 28,0 L 20,18 L 12,0 Z" fill={jewel} stroke={INK} strokeWidth={1.6} />
          <circle cx={20} cy={42} r={14} fill={metal} {...line} />
          <circle cx={20} cy={42} r={9.5} fill="none" stroke={INK} strokeWidth={1.3} />
          <path d="M 20,34.5 L 22.2,39.6 L 27.8,40.1 L 23.5,43.7 L 24.8,49.1 L 20,46.2 L 15.2,49.1 L 16.5,43.7 L 12.2,40.1 L 17.8,39.6 Z" fill={INK} />
        </svg>
      );
    case 'cup':
      return (
        <svg viewBox="0 0 60 70" className="block w-full" aria-hidden>
          <path d="M 12,10 Q 0,10 2,22 Q 4,32 16,32 M 48,10 Q 60,10 58,22 Q 56,32 44,32" fill="none" stroke={INK} strokeWidth={6} />
          <path d="M 12,10 Q 0,10 2,22 Q 4,32 16,32 M 48,10 Q 60,10 58,22 Q 56,32 44,32" fill="none" stroke={metal} strokeWidth={3.4} />
          <path d="M 12,4 L 48,4 Q 48,34 30,40 Q 12,34 12,4 Z" fill={metal} {...line} />
          <rect x={26} y={39} width={8} height={12} fill={metal} {...line} />
          <path d="M 16,51 L 44,51 L 48,62 L 12,62 Z" fill={metal} {...line} />
          <rect x={9} y={61} width={42} height={7} rx={1.5} fill="#2a2018" stroke={INK} strokeWidth={1.8} />
          <path d="M 17,7 L 24,7 L 22,30 Q 18,24 17,7 Z" fill="#fff" opacity={0.35} />
        </svg>
      );
    case 'trophy':
      return (
        <svg viewBox="0 0 50 80" className="block w-full" aria-hidden>
          {/* A figure with its arms up, on a column, on a block. */}
          <circle cx={25} cy={7} r={5} fill={metal} {...line} />
          <path d="M 25,12 L 31,16 L 40,4 L 43,7 L 33,24 L 31,38 L 19,38 L 17,24 L 7,7 L 10,4 L 19,16 Z" fill={metal} {...line} />
          <rect x={20} y={38} width={10} height={18} fill={metal} {...line} />
          <path d="M 12,56 L 38,56 L 41,66 L 9,66 Z" fill={metal} {...line} />
          <rect x={5} y={65} width={40} height={12} rx={1.5} fill="#2a2018" stroke={INK} strokeWidth={1.8} />
          <rect x={14} y={68.5} width={22} height={5} fill={metal} stroke={INK} strokeWidth={1} />
        </svg>
      );
    case 'case':
      return (
        <svg viewBox="0 0 70 50" className="block w-full" aria-hidden>
          <path d="M 26,12 L 26,5 Q 26,2 29,2 L 41,2 Q 44,2 44,5 L 44,12" fill="none" stroke={INK} strokeWidth={4.2} />
          <rect x={3} y={11} width={64} height={36} rx={4} fill={metal} {...line} />
          <path d="M 3,27 L 67,27" stroke={INK} strokeWidth={1.8} />
          <rect x={12} y={23} width={8} height={8} rx={1.5} fill="#f4f2ea" stroke={INK} strokeWidth={1.3} />
          <rect x={50} y={23} width={8} height={8} rx={1.5} fill="#f4f2ea" stroke={INK} strokeWidth={1.3} />
          <path d="M 8,14 L 20,14 L 14,44 L 6,44 Z" fill="#fff" opacity={0.3} />
        </svg>
      );
    case 'ring':
      return (
        <svg viewBox="0 0 40 46" className="block w-full" aria-hidden>
          <circle cx={20} cy={28} r={14} fill="none" stroke={INK} strokeWidth={8.5} />
          <circle cx={20} cy={28} r={14} fill="none" stroke={metal} strokeWidth={5.5} />
          <path d="M 12,10 L 20,1 L 28,10 L 20,17 Z" fill={jewel} {...line} />
          <path d="M 15,9 L 20,3.5 L 20,14 Z" fill="#fff" opacity={0.5} />
        </svg>
      );
  }
}

/** A prize on its own, filling whatever box it is put in: what hangs over a ladder match. */
export function PrizeHung({ look }: { look?: BeltLook }) {
  const kind = prizeKind(look);
  if (kind === 'belt' || !look) return <Belt look={look} />;
  return (
    <div className="absolute inset-x-[30%] bottom-0" data-prize={kind}>
      <PrizeArt kind={kind} metal={look.colorway.plate} jewel={JEWELS[hash(look.id) % JEWELS.length]!} />
    </div>
  );
}

/** A title's prize, whatever it is, where it belongs on the figure: `n` counts only the belts somebody is carrying. */
export function Prize({ look, n, raised }: { look: BeltLook; n: number; raised: boolean }) {
  const kind = prizeKind(look);
  if (kind === 'belt') return <Belt look={look} at={placeOf(n, raised)} />;
  const place = raised && n === 0 ? WORN[kind].raised : WORN[kind].carried;
  if (!place) return null;
  return (
    <div className="pointer-events-none absolute" style={place} data-prize={kind}>
      <PrizeArt kind={kind} metal={look.colorway.plate} jewel={JEWELS[hash(look.id) % JEWELS.length]!} />
    </div>
  );
}

export function Belt({ look = DEFAULT, at = 'overhead' }: { look?: BeltLook; at?: BeltPlace }) {
  const uid = useId().replace(/:/g, '');
  const seed = hash(look.id);
  const d: BeltDesign = look.design ?? {};
  const { strap, plate: metal } = look.colorway;
  const world = look.tier === 'world';
  const shape = d.plate && d.plate !== 'tier' ? d.plate : tierPlate(look.tier);
  const paired = shape === 'twin';
  const seededJewel = JEWELS[seed % JEWELS.length]!;
  const jewel = d.jewel ?? seededJewel;
  const sideChoice = d.sides && d.sides !== 'auto' ? d.sides : (['round', 'square', 'diamond'] as const)[(seed >>> 5) % 3]!;
  const emblem: Exclude<BeltEmblem, 'auto'> =
    d.emblem && d.emblem !== 'auto' ? d.emblem : DECORATED.has(shape) ? 'none' : SEEDED_EMBLEMS[(seed >>> 9) % 5]!;
  const sides = world ? [16, 27, 93, 104] : [22, 98];
  const grow = d.giant ? 1.32 : 1;
  const plateTransform = grow === 1 ? undefined : `translate(60 20) scale(${grow}) translate(-60 -20)`;
  const neon = d.neon ?? null;
  const path = paired ? null : PLATE_PATH[shape as keyof typeof PLATE_PATH];
  const spin = d.spinner ? { className: 'belt-spin', style: { transformOrigin: '60px 20px' } } : {};
  return (
    <svg
      viewBox="0 0 120 40"
      className="pointer-events-none absolute overflow-visible"
      style={PLACES[at]}
      data-belt={look.tier}
      data-design={look.design ? 'custom' : undefined}
      aria-hidden
    >
      {neon && (
        <defs>
          <filter id={`${uid}-glow`} x="-30%" y="-60%" width="160%" height="220%">
            <feGaussianBlur stdDeviation={1.8} />
          </filter>
        </defs>
      )}

      <Strap kind={d.strap ?? 'leather'} strap={strap} metal={metal} pat={uid} />
      {/* Women's titles carry a thin coloured edge to the strap. */}
      {look.division === 'womens' && (d.strap ?? 'leather') === 'leather' && (
        <path d="M 2,14 Q 20,10 40,10 L 80,10 Q 100,10 118,14" stroke={seededJewel} strokeWidth={1.6} fill="none" />
      )}
      {neon && (
        <path
          className="belt-neon"
          d="M 2,14 Q 20,10 40,10 L 80,10 Q 100,10 118,14 M 2,26 Q 20,30 40,30 L 80,30 Q 100,30 118,26"
          stroke={neon}
          strokeWidth={1.4}
          fill="none"
          filter={`url(#${uid}-glow)`}
        />
      )}

      {/* Side plates. */}
      {sideChoice !== 'none' &&
        sides.map((x) =>
          sideChoice === 'round' ? (
            <circle key={x} cx={x} cy={20} r={world ? 4.6 : 5.6} fill={metal} stroke={INK} strokeWidth={1.5} />
          ) : sideChoice === 'square' ? (
            <rect key={x} x={x - (world ? 4 : 5)} y={world ? 15 : 14} width={world ? 8 : 10} height={world ? 10 : 12} rx={2} fill={metal} stroke={INK} strokeWidth={1.5} />
          ) : (
            <path key={x} d={`M ${x},${world ? 14 : 13} L ${x + (world ? 4.6 : 5.6)},20 L ${x},${world ? 26 : 27} L ${x - (world ? 4.6 : 5.6)},20 Z`} fill={metal} stroke={INK} strokeWidth={1.5} />
          ),
        )}
      {sideChoice !== 'none' && sides.map((x) => <circle key={`j${x}`} cx={x} cy={20} r={1.4} fill={jewel} stroke={INK} strokeWidth={0.5} />)}

      {/* The main plate, its raised border, and what is on it. */}
      <g transform={plateTransform}>
        {neon && path && <path className="belt-neon" d={path} fill="none" stroke={neon} strokeWidth={3.2} filter={`url(#${uid}-glow)`} />}
        {neon && paired && (
          <g className="belt-neon" fill="none" stroke={neon} strokeWidth={3.2} filter={`url(#${uid}-glow)`}>
            <circle cx={50} cy={20} r={13} />
            <circle cx={70} cy={20} r={13} />
          </g>
        )}
        <g {...spin}>
          {paired ? (
            <>
              <circle cx={50} cy={20} r={13} fill={metal} stroke={INK} strokeWidth={2} />
              <circle cx={70} cy={20} r={13} fill={metal} stroke={INK} strokeWidth={2} />
              <circle cx={50} cy={20} r={9.4} fill="none" stroke={INK} strokeWidth={1.1} />
              <circle cx={70} cy={20} r={9.4} fill="none" stroke={INK} strokeWidth={1.1} />
              <g transform="translate(-10 0) scale(0.82) translate(13.2 4.4)">
                <Emblem kind={emblem} ink={INK} />
              </g>
              <g transform="translate(10 0) scale(0.82) translate(13.2 4.4)">
                <Emblem kind={emblem} ink={INK} />
              </g>
            </>
          ) : (
            <>
              <path d={path!} fill={metal} stroke={INK} strokeWidth={2.2} strokeLinejoin="round" />
              {!DECORATED.has(shape) && shape !== 'hubcap' && (
                <g transform="translate(60 20) scale(0.8) translate(-60 -20)">
                  <path d={path!} fill="none" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
                </g>
              )}
              <PlateDetail shape={shape} metal={metal} />
              <Emblem kind={emblem} ink={INK} />
              {/* Jewels round the plate: more of them the bigger the title. */}
              {!DECORATED.has(shape) &&
                (world ? [[44, 12], [76, 12], [42, 24], [78, 24], [60, 34.5]] : [[43, 20], [77, 20]]).map(([x, y]) => (
                  <circle key={`${x}-${y}`} cx={x} cy={y} r={1.6} fill={jewel} stroke={INK} strokeWidth={0.6} />
                ))}
            </>
          )}
        </g>
      </g>
      {/* The light catching it. */}
      <path d="M 44,6 L 54,6 L 46,34 L 40,30 Z" fill="#fff" opacity={0.32} />
    </svg>
  );
}

/**
 * A title's prize on its own, for menus: the championship builder in the
 * new-game setup and the belt list on the Promotion screen. The same drawing
 * the match viewer puts round a waist — tier-shaped plate, emblem, jewels,
 * side plates, stitched strap — or the cup, crown or trophy a title is named
 * for. Sized by its container's width; the box keeps the belt's 3:1 shape.
 */
export function TitleShowcase({ look, className = '' }: { look: BeltLook; className?: string }) {
  const kind = prizeKind(look);
  return (
    <div className={`relative aspect-[3/1] ${className}`} data-prize={kind}>
      {kind === 'belt' ? (
        <Belt look={look} at="display" />
      ) : (
        <div className="absolute inset-y-0 left-1/2 flex h-full -translate-x-1/2 items-center [&>svg]:h-full [&>svg]:w-auto">
          <PrizeArt kind={kind} metal={look.colorway.plate} jewel={JEWELS[hash(look.id) % JEWELS.length]!} />
        </div>
      )}
    </div>
  );
}
