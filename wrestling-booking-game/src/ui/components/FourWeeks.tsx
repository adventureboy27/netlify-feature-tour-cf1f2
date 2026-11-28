// Tonight and the three weeks after it, across the top of every screen.
//
// A booker plans a month at a time, but the game never says "month" here on
// purpose: four weeks is the window that matters (is the pay-per-view inside
// it? the holiday? the joint show?) and naming the month would make the strip
// read like a date, which this game does not have. Each week is its number,
// the night that matters most in it, and whatever else is on.
//
// Read-only: it reports, it never advises (WeekStrip's rule). Tonight is lit.

import { useGameStore } from '../../state/store';
import { calendarMonths, type WeekMark } from '../../engine/world/calendarView';
import { weekLabel } from '../../engine/world/calendar';
import { CUP_MONTH } from '../../engine/world/cup';
import { holidayForWeek } from '../../engine/world/seasons';

const TONE: Record<WeekMark, { tile: string; tag: string; word: string }> = {
  none: { tile: 'border-neutral-800 bg-neutral-900/70', tag: 'bg-neutral-800 text-neutral-500', word: 'Dark' },
  houseShow: { tile: 'border-neutral-700 bg-neutral-900/80', tag: 'bg-neutral-700 text-neutral-200', word: 'Road' },
  television: { tile: 'border-sky-900 bg-sky-950/50', tag: 'bg-sky-700 text-white', word: 'TV' },
  ppv: { tile: 'border-amber-600 bg-amber-950/60', tag: 'bg-amber-500 text-neutral-950', word: 'PPV' },
  supershow: { tile: 'border-fuchsia-700 bg-fuchsia-950/50', tag: 'bg-fuchsia-600 text-white', word: 'Joint' },
  cup: { tile: 'border-emerald-600 bg-emerald-950/50', tag: 'bg-emerald-500 text-neutral-950', word: 'Cup' },
};

export function FourWeeks() {
  const world = useGameStore((s) => s.world);
  if (!world?.promotion.schedule) return null;

  const weeks = calendarMonths(world.week, 3, {
    now: world.week,
    schedule: world.promotion.schedule,
    settings: world.settings,
    cupMonth: CUP_MONTH,
  })
    .flatMap((m) => m.weeks)
    .filter((w) => w.week >= world.week)
    .slice(0, 4);

  return (
    <ol data-testid="four-weeks" aria-label="This week and the next three" className="grid min-w-0 grid-cols-4 gap-1.5">
      {weeks.map((w) => {
        const tone = TONE[w.mark];
        const now = w.week === world.week;
        const roads = w.nights.filter((n) => n.mark === 'houseShow').length;
        const holiday = holidayForWeek(w.week);
        const specials = (world.impromptuShows ?? []).filter((s) => s.week === w.week);
        const extras = [
          roads > 0 && w.mark !== 'houseShow' ? `+${roads} road` : null,
          holiday?.name ?? null,
          ...specials.map((s) => s.name),
        ].filter(Boolean) as string[];
        return (
          <li
            key={w.week}
            data-testid={`four-weeks-${w.week}`}
            data-now={now ? 'yes' : 'no'}
            title={[`Week ${weekLabel(w.week, world.settings).weekOfYear}`, w.day ? `${w.label} (${w.day})` : w.label, ...extras].join(' — ')}
            className={`min-w-0 rounded-lg border-2 px-2 py-1 ${tone.tile} ${now ? 'shadow-[0_0_0_2px_rgba(251,191,36,0.9),3px_3px_0_#000]' : 'shadow-[2px_2px_0_#000] opacity-90'}`}
          >
            <div className="flex items-center gap-1.5">
              <span className={`text-[10px] font-black uppercase tracking-wider ${now ? 'text-amber-300' : 'text-neutral-400'}`}>
                {now ? 'Tonight' : `Wk ${weekLabel(w.week, world.settings).weekOfYear}`}
              </span>
              {now && <span className="text-[10px] font-bold text-neutral-500">wk {weekLabel(w.week, world.settings).weekOfYear}</span>}
              <span className={`ml-auto rounded px-1 text-[9px] font-black uppercase ${tone.tag}`}>{tone.word}</span>
            </div>
            <div className="truncate text-[12px] font-bold leading-tight text-neutral-100">
              {w.label}
              {w.day && <span className="font-normal text-neutral-500"> · {w.day.slice(0, 3)}</span>}
            </div>
            <div className={`truncate text-[10px] leading-tight ${holiday ? 'text-amber-300/90' : 'text-neutral-500'}`}>{extras.join(' · ') || ' '}</div>
          </li>
        );
      })}
    </ol>
  );
}
