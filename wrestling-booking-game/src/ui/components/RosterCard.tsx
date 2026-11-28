// One wrestler in the roster screen's list: enough to compare people without
// clicking every row.
//
// Top row: face, name, alignment, a gold CHAMP if they hold anything. Bottom
// row: popularity, condition and momentum as word pills with a sliver of bar,
// a red INJ badge with the weeks out, and their mood at the end. Words and bars, never numbers (§0);
// the weeks out are a date, not a rating, the same licence MiniStats takes.
//
// Roster-only on purpose. WrestlerRow is the shared row for every picker and
// list in the game, and it answers a different question (can they work
// tonight, and the one reason to use them); this one is for browsing your
// own people.

import type { Stable, Title, Wrestler, WorldSettings } from '../../engine/types';
import { alignmentLabel } from '../../engine/career/scouting';
import { billedAs } from '../../engine/generate/nickname';
import { groupOf } from '../../engine/world/tagTeams';
import { PaperDoll, lookSubjectOf } from '../paperdoll/PaperDoll';
import { MoodFace } from './Mood';
import { conditionGrade, momentumGrade, shortWord, statGrade, type Grade } from './grades';

/** Face blue, heel red, tweener amber: the roster's own convention, readable at a glance. */
export const ALIGNMENT_BADGE: Record<'Face' | 'Heel' | 'Tweener', string> = {
  Face: 'bg-sky-600 text-white',
  Heel: 'bg-rose-600 text-white',
  Tweener: 'bg-amber-500 text-neutral-950',
};

function StatPill({ label, grade, value, title }: { label: string; grade: Grade; value: number; title: string }) {
  return (
    <span
      title={`${title}: ${grade.word}`}
      className="flex min-w-[58px] flex-col gap-[3px] rounded-md bg-neutral-950/70 px-1.5 py-1 ring-1 ring-inset ring-neutral-800"
    >
      <span className="flex items-baseline justify-between gap-1 leading-none">
        <span className="font-mono text-[9px] font-bold text-neutral-500">{label}</span>
        <span className={`text-[9px] font-bold ${grade.ink}`}>{shortWord(grade)}</span>
      </span>
      <span className="h-[3px] overflow-hidden rounded-full bg-neutral-800">
        <span className={`block h-full rounded-full ${grade.bar}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </span>
    </span>
  );
}

export function RosterCard({
  wrestler: w,
  settings,
  titles,
  stables,
  selected,
  onClick,
}: {
  wrestler: Wrestler;
  settings: WorldSettings;
  titles: readonly Title[];
  stables: readonly Stable[];
  selected: boolean;
  onClick: () => void;
}) {
  const alignment = alignmentLabel(w.alignment);
  const belts = titles.filter((t) => !t.vacant && t.currentHolderIds.includes(w.id));
  const group = groupOf(stables, w.id);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex w-full items-center gap-3 rounded-lg border p-2 text-left transition ${
        selected
          ? 'border-emerald-500 bg-emerald-950/30 shadow-[0_0_0_1px_rgb(16,185,129),0_0_18px_-6px_rgb(16,185,129)]'
          : 'border-neutral-800 bg-neutral-900 hover:border-neutral-600'
      }`}
    >
      <div className="relative shrink-0 overflow-hidden rounded-md ring-1 ring-neutral-700">
        <PaperDoll photoDataUrl={w.photoDataUrl} name={w.name} lookSubject={lookSubjectOf(w)} size="thumb" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="truncate text-sm font-bold text-neutral-50">{billedAs(w)}</span>
          <span className={`shrink-0 rounded px-1.5 py-px text-[9px] font-black tracking-wide ${ALIGNMENT_BADGE[alignment]}`}>
            {alignment.toUpperCase()}
          </span>
          {belts.length > 0 && (
            <span
              className="shrink-0 rounded bg-amber-400 px-1.5 py-px text-[9px] font-black tracking-wide text-neutral-950"
              title={belts.map((b) => b.name).join(', ')}
            >
              ★ CHAMP
            </span>
          )}
        </div>
        {group && <span className="-mt-1 truncate text-[10px] text-sky-400">{group.name}</span>}
        <div className="flex flex-wrap items-center gap-1.5">
          <StatPill label="POP" grade={statGrade(w.popularity)} value={w.popularity} title="Popularity" />
          <StatPill label="CON" grade={conditionGrade(w.health)} value={w.health} title="Condition" />
          <StatPill label="MOM" grade={momentumGrade(w.momentum)} value={w.momentum} title="Momentum" />
          {w.injury && (
            <span
              className="rounded-md bg-rose-600 px-1.5 py-1 text-[10px] font-black text-white"
              title={`${w.injury.description}: out ${w.injury.weeksRemaining} ${w.injury.weeksRemaining === 1 ? 'week' : 'weeks'}`}
            >
              INJ {w.injury.weeksRemaining}w
            </span>
          )}
          <span className="ml-auto" title="How they feel about you">
            <MoodFace wrestler={w} settings={settings} size="sm" />
          </span>
        </div>
      </div>
    </button>
  );
}
