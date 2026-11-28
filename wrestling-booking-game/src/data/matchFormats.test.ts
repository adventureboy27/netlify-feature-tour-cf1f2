import { describe, expect, it } from 'vitest';
import { formatOf, matchFormatById, overflowFor, spotsOf } from './matchFormats';
import type { SegmentRole } from '../engine/types';

const p = (wrestlerId: string, side: number): SegmentRole => ({ wrestlerId, side, role: 'competitor' });

describe('match formats', () => {
  it('reads a match filled some other way as the shape its people make', () => {
    expect(formatOf({ participants: [], stipulation: null }).id).toBe('singles');
    expect(formatOf({ participants: [p('a', 0), p('b', 1)], stipulation: null }).id).toBe('singles');
    expect(formatOf({ participants: [p('a', 0), p('b', 0), p('c', 1), p('d', 1)], stipulation: null }).id).toBe('tag');
    expect(formatOf({ participants: [p('a', 0), p('b', 1), p('c', 2)], stipulation: null }).id).toBe('tripleThreat');
    expect(formatOf({ participants: [p('a', 0), p('b', 0), p('c', 1)], stipulation: null }).id).toBe('handicap');
    expect(formatOf({ participants: [p('a', 0)], stipulation: 'battleRoyal' }).id).toBe('battleRoyal');
  });

  it('keeps the format the booker picked, even half-filled', () => {
    expect(formatOf({ participants: [p('a', 0)], stipulation: null, format: 'fourWay' }).id).toBe('fourWay');
  });

  it('numbers the spaces across the whole match, side by side', () => {
    const spots = spotsOf({ participants: [p('a', 0), p('c', 1)], stipulation: null, format: 'tag' });
    expect(spots.map((s) => [s.number, s.side, s.wrestlerId])).toEqual([
      [1, 0, 'a'],
      [2, 0, null],
      [3, 1, 'c'],
      [4, 1, null],
    ]);
  });

  it('sends back whoever no longer fits a smaller format', () => {
    const tag = { participants: [p('a', 0), p('b', 0), p('c', 1), p('d', 1)] };
    expect(overflowFor(tag, matchFormatById('singles')).sort()).toEqual(['b', 'd']);
    const four = { participants: [p('a', 0), p('b', 1), p('c', 2), p('d', 3)] };
    expect(overflowFor(four, matchFormatById('tripleThreat'))).toEqual(['d']);
  });
});
