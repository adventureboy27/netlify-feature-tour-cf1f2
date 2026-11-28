// How many people a match is for, and on how many sides — what the card
// builder draws as spaces to drag wrestlers into ("1 of 4", "2 of 4"...).
//
// Display only. The simulation has never had a format: a match is whoever is
// in it, split into sides, and it still is. A booker who leaves a tag match
// one man short runs a handicap match, exactly as before. This is just the
// shape the builder offers, and remembers, while the card is being built.

import type { MatchFormatId, Segment } from '../engine/types';

export interface MatchFormat {
  id: MatchFormatId;
  label: string;
  /** How many people on each side, side by side. */
  shape: readonly number[];
  /** Fewer than this many and it is not really this match (a battle royal needs eight). */
  minimum?: number;
  /** The stipulation this format is, when it is one. */
  stipulationId?: string;
}

export const MATCH_FORMATS: readonly MatchFormat[] = [
  { id: 'singles', label: 'Singles', shape: [1, 1] },
  { id: 'tag', label: 'Tag team', shape: [2, 2] },
  { id: 'tripleThreat', label: 'Triple threat', shape: [1, 1, 1] },
  { id: 'fourWay', label: 'Fatal four-way', shape: [1, 1, 1, 1] },
  { id: 'sixMan', label: 'Six-man tag', shape: [3, 3] },
  { id: 'handicap', label: 'Handicap', shape: [2, 1] },
  { id: 'eightMan', label: 'Eight-man tag', shape: [4, 4] },
  { id: 'tripleTag', label: 'Triple-threat tag', shape: [2, 2, 2] },
  { id: 'battleRoyal', label: 'Battle royal', shape: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], minimum: 8, stipulationId: 'battleRoyal' },
];

const BY_ID = new Map(MATCH_FORMATS.map((f) => [f.id, f]));

export function matchFormatById(id: MatchFormatId): MatchFormat {
  return BY_ID.get(id) ?? MATCH_FORMATS[0]!;
}

/** People per side, in side order, for whoever is in it now. */
export function shapeOf(segment: Pick<Segment, 'participants'>): number[] {
  const counts = new Map<number, number>();
  for (const p of segment.participants) counts.set(p.side, (counts.get(p.side) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => a[0] - b[0]).map(([, n]) => n);
}

/**
 * The format a match is: the one the booker picked, or — for a match filled
 * some other way (the office's auto-fill, an old save) — the one its people
 * already make. Anything that fits nothing on the list is the smallest format
 * that holds it.
 */
export function formatOf(segment: Pick<Segment, 'participants' | 'format' | 'stipulation'>): MatchFormat {
  if (segment.format) return matchFormatById(segment.format);
  if (segment.stipulation === 'battleRoyal') return matchFormatById('battleRoyal');
  const shape = shapeOf(segment);
  if (shape.length === 0) return matchFormatById('singles');
  const exact = MATCH_FORMATS.find((f) => f.shape.length === shape.length && f.shape.every((n, i) => n === shape[i]));
  if (exact) return exact;
  if (shape.every((n) => n === 1) && shape.length > 4) return matchFormatById('battleRoyal');
  return (
    MATCH_FORMATS.find((f) => f.shape.length >= shape.length && shape.every((n, i) => n <= (f.shape[i] ?? 0))) ??
    matchFormatById('battleRoyal')
  );
}

export interface Spot {
  /** Which side this space is on. */
  side: number;
  /** Who is standing in it, if anybody. */
  wrestlerId: Id | null;
  /** 1-based, across the whole match: "2 of 4". */
  number: number;
}
type Id = string;

/** The spaces of a match in its format, with whoever is in each. Side by side, first come first. */
export function spotsOf(segment: Pick<Segment, 'participants' | 'format' | 'stipulation'>): Spot[] {
  const format = formatOf(segment);
  const spots: Spot[] = [];
  format.shape.forEach((size, side) => {
    const here = segment.participants.filter((p) => p.side === side).map((p) => p.wrestlerId);
    for (let k = 0; k < size; k++) spots.push({ side, wrestlerId: here[k] ?? null, number: spots.length + 1 });
  });
  return spots;
}

/** Who no longer fits once a match changes to this format: extra people on a side, and anybody on a side it does not have. */
export function overflowFor(segment: Pick<Segment, 'participants'>, format: MatchFormat): string[] {
  const out: string[] = [];
  const seen = new Map<number, number>();
  for (const p of segment.participants) {
    const n = (seen.get(p.side) ?? 0) + 1;
    seen.set(p.side, n);
    if (p.side >= format.shape.length || n > format.shape[p.side]!) out.push(p.wrestlerId);
  }
  return out;
}
