import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../rng';
import { generateWrestler } from '../generate/wrestler';
import { noteBestMatch, type MatchNote } from './bestMatches';
import { BEST_MATCHES_KEPT } from '../../data/careerRecords';

const rng = mulberry32(5);
const names = new Set<string>();
const [me, partner, foe1, foe2] = Array.from({ length: 4 }, () => generateWrestler(rng, names));
const byId = new Map([me, partner, foe1, foe2].map((w) => [w!.id, w!]));
const nameOf = (id: string) => byId.get(id)?.name ?? null;
const note = (rating: number, week: number): MatchNote => ({
  rating,
  week,
  event: 'Thunder Waffle',
  promotionName: 'SCW',
  participants: [
    { id: me!.id, side: 0 },
    { id: partner!.id, side: 0 },
    { id: foe1!.id, side: 1 },
    { id: foe2!.id, side: 1 },
  ],
  stipulation: 'Tables',
});

describe('best matches on the file', () => {
  it('keeps who it was against, who they were with, where, when and how it went', () => {
    const w = { ...me!, career: { ...me!.career, bestMatches: undefined } };
    noteBestMatch(w, 'win', note(88, 12), nameOf);
    expect(w.career.bestMatches).toEqual([
      { rating: 88, week: 12, event: 'Thunder Waffle', promotionName: 'SCW', opponentNames: [foe1!.name, foe2!.name], partnerNames: [partner!.name], outcome: 'win', stipulation: 'Tables' },
    ]);
  });

  it('keeps only the best few, best first, and the first time they hit a level beats a later tie', () => {
    const w = { ...me!, career: { ...me!.career } };
    delete w.career.bestMatches;
    const ratings = [40, 91, 55, 91, 72, 30, 85, 60];
    ratings.forEach((r, i) => noteBestMatch(w, 'win', note(r, i + 1), nameOf));
    const kept = w.career.bestMatches!;
    expect(kept).toHaveLength(BEST_MATCHES_KEPT);
    expect(kept.map((m) => m.rating)).toEqual([91, 91, 85, 72, 60]);
    expect(kept[0]!.week).toBe(2);
  });

  it('ignores a match they were not in', () => {
    const w = { ...me!, career: { ...me!.career, bestMatches: undefined } };
    noteBestMatch(w, 'win', { ...note(90, 3), participants: [{ id: foe1!.id, side: 0 }, { id: foe2!.id, side: 1 }] }, nameOf);
    expect(w.career.bestMatches).toBeUndefined();
  });
});
