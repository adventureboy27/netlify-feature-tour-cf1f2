// The best nights of somebody's career, on their profile: the stars, who it
// was against, where and when. Kept by engine/career/bestMatches.ts.

import type { Wrestler, WorldSettings } from '../../engine/types';
import { ratingToStars } from '../../engine/economy/showRating';
import { weekLabel } from '../../engine/world/calendar';
import { Stars } from './display';

const OUTCOME: Record<string, { text: string; tone: string }> = {
  win: { text: 'Won', tone: 'text-emerald-400' },
  loss: { text: 'Lost', tone: 'text-rose-400' },
  draw: { text: 'Draw', tone: 'text-neutral-400' },
  dnf: { text: 'Hurt', tone: 'text-amber-400' },
};

export function BestMatches({ wrestler, settings }: { wrestler: Wrestler; settings: WorldSettings }) {
  const best = wrestler.career.bestMatches ?? [];
  if (best.length === 0) return null;
  return (
    <div data-testid="best-matches" className="mt-1">
      <div className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Best matches</div>
      <ul className="flex flex-col gap-0.5">
        {best.map((m, i) => {
          const when = weekLabel(m.week, settings);
          const against = m.opponentNames.length > 0 ? `vs. ${m.opponentNames.join(' & ')}` : 'A match';
          const outcome = OUTCOME[m.outcome];
          return (
            <li key={`${m.week}-${i}`} className="flex items-baseline gap-2 text-[11px]">
              <span className="w-[4.5em] shrink-0 text-[12px]">
                <Stars stars={ratingToStars(m.rating)} />
              </span>
              <span className="min-w-0 flex-1 truncate">
                <span className="text-neutral-200">{against}</span>
                {m.partnerNames.length > 0 && <span className="text-neutral-500"> with {m.partnerNames.join(' & ')}</span>}
                {m.stipulation && <span className="text-neutral-500"> · {m.stipulation}</span>}
                <span className="text-neutral-500">
                  {' '}
                  — {m.event}, {when.month} {when.year}
                </span>
              </span>
              {outcome && <span className={`shrink-0 text-[10px] font-semibold ${outcome.tone}`}>{outcome.text}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
