// The best nights of somebody's career, kept on their file: what it was
// rated, who it was against, where and when. The profile lists them with
// their stars (ui/components/WrestlerDetail.tsx). Every place that puts a
// match on somebody's record (sim/aftermath.ts's applyAftermath) notes it
// here as well, so a classic on a rival's show or in a one-night cup counts
// the same as one on the player's own card.

import { BEST_MATCHES_KEPT } from '../../data/careerRecords';
import type { AftermathChange } from '../sim/aftermath';
import type { BestMatch, Id, Wrestler } from '../types';

export interface MatchNote {
  rating: number;
  week: number;
  /** The show, in words: a big show's name, or "<company> TV". */
  event: string;
  promotionName: string;
  /** Everybody in it, by side. */
  participants: readonly { id: Id; side: number }[];
  stipulation?: string | null;
}

/**
 * Note this match on `w`'s file if it is one of their best. Ties keep the
 * earlier one — the first time somebody hit that level is the one that counts.
 */
export function noteBestMatch(w: Wrestler, outcome: AftermathChange['outcome'], note: MatchNote, nameOf: (id: Id) => string | null): void {
  const mine = note.participants.find((p) => p.id === w.id);
  if (!mine) return;
  const others = note.participants.filter((p) => p.id !== w.id);
  const entry: BestMatch = {
    rating: note.rating,
    week: note.week,
    event: note.event,
    promotionName: note.promotionName,
    opponentNames: others.filter((p) => p.side !== mine.side).map((p) => nameOf(p.id)).filter((n): n is string => Boolean(n)),
    partnerNames: others.filter((p) => p.side === mine.side).map((p) => nameOf(p.id)).filter((n): n is string => Boolean(n)),
    outcome,
    ...(note.stipulation ? { stipulation: note.stipulation } : {}),
  };
  const kept = [...(w.career.bestMatches ?? []), entry];
  kept.sort((a, b) => b.rating - a.rating || a.week - b.week);
  w.career.bestMatches = kept.slice(0, BEST_MATCHES_KEPT);
}
