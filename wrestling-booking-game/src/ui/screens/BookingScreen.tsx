// The card — its own screen, and nothing else on it.
//
// The roster stands down both sides (men left, women right) and tonight's
// show runs down the middle; the champions sit across the top in their own
// strip. Building the card is dragging people into it (ui/card/CardBuilder).
// Everything else about the night — officials, vignettes, what the rest of
// the roster does, the notices — is on Show prep, one step further along the
// week. Per §9 there is no time pressure and no warnings: the game will let
// you book Loser Leaves between two strangers and find out.

import { useGameStore } from '../../state/store';
import { bigShowName, isBigShowWeek, scheduleOf } from '../../engine/world/schedule';
import { holidayForWeek } from '../../engine/world/seasons';
import { promotionTheme } from '../components/chrome';
import { CardBuilder } from '../card/CardBuilder';
import { FirstWeekGuide } from './ShowPrepScreen';

const DISPLAY = { fontFamily: 'Impact, Haettenschweiler, "Arial Narrow Bold", "Franklin Gothic Heavy", "Arial Black", sans-serif' };

export function BookingScreen({
  onRunShow,
  onOpenSlot,
  onShowPrep,
  onFreeAgents,
}: {
  onRunShow: () => void;
  /** A match's own Cast/Rules/Stakes screen. `cast` says whether it already has both sides filled. */
  onOpenSlot: (slotIndex: number, cast: boolean) => void;
  onShowPrep: () => void;
  onFreeAgents?: () => void;
}) {
  const world = useGameStore((s) => s.world);
  const autoFill = useGameStore((s) => s.autoFillCard);
  if (!world) return null;

  const filled = world.currentCard.filter((s) => new Set(s.participants.map((p) => p.side)).size >= 2).length;
  const schedule = scheduleOf(world.promotion, world.settings);
  const ppv = isBigShowWeek(world.week, schedule, world.settings);
  const name = ppv ? (bigShowName(world.week, schedule, world.settings) ?? 'The big one') : (schedule.shows.find((s) => s.televised)?.name ?? "This week's card");
  const day = schedule.shows.find((s) => s.televised)?.day ?? 'Tonight';
  const holiday = holidayForWeek(world.week);
  const theme = promotionTheme(world.promotion.identity);
  // The calls stop the night until they are answered. They are answered on
  // Show prep; the card only says they are there.
  // A backyard start signs two people and leaves the rest in the free-agent
  // pool on purpose. "Fill the card" can only book who is signed, so a thin
  // roster says so — a fact about the roster, not advice about the card.
  const signed = world.promotion.rosterIds.filter((id) => world.wrestlers[id]?.role === 'wrestler').length;
  const thin = signed < world.currentCard.length * 2;
  const calls = [world.pendingWeatherCall, world.pendingRingCall, world.pendingTruckCall, world.pendingNoShowCall].filter(Boolean).length;

  return (
    <div className="p-6 text-neutral-100">
      {world.showHistory.length === 0 && <FirstWeekGuide />}
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className={`text-[10px] font-bold uppercase tracking-[0.2em] ${ppv ? 'text-amber-400' : 'text-neutral-500'}`}>
            {ppv ? 'Pay-per-view' : day} · the card
          </div>
          <h1 className={`text-4xl font-black uppercase italic leading-none ${ppv ? 'text-amber-300' : ''}`} style={DISPLAY}>
            {name}
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            {filled} of {world.currentCard.length} matches booked
            {holiday && <span className="text-amber-300"> · {holiday.name}</span>}
            <span className="text-neutral-600"> · click a match, then drag or click people into it</span>
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            data-testid="auto-fill"
            onClick={autoFill}
            className="rounded-lg border-2 border-neutral-950 bg-neutral-800 px-3 py-2 text-xs font-semibold text-neutral-200 shadow-[3px_3px_0_#000] hover:bg-neutral-700"
            title="Let the office book the empty spaces"
          >
            Fill the card
          </button>
          <button
            type="button"
            data-testid="to-show-prep"
            onClick={onShowPrep}
            className="rounded-lg border-2 border-neutral-950 bg-neutral-800 px-3 py-2 text-xs font-semibold text-neutral-200 shadow-[3px_3px_0_#000] hover:bg-neutral-700"
          >
            Show prep →
          </button>
          <button
            type="button"
            onClick={onRunShow}
            className={`rounded-lg border-2 border-neutral-950 px-4 py-2 text-sm font-black uppercase italic text-white shadow-[3px_3px_0_#000] ${theme.action}`}
            style={DISPLAY}
          >
            Run the show
          </button>
        </div>
      </header>

      {thin && (
        <div data-testid="thin-roster" className="mb-4 flex items-center justify-between gap-3 rounded-xl border-2 border-neutral-950 bg-sky-950/70 px-4 py-2.5 text-sm text-sky-100 shadow-[3px_3px_0_#000]">
          <span>
            {signed === 1 ? 'One wrestler is' : `${signed} wrestlers are`} signed — enough for {Math.floor(signed / 2)} of tonight&rsquo;s {world.currentCard.length} matches. Everybody else is still a free agent.
          </span>
          {onFreeAgents && (
            <button type="button" data-testid="thin-roster-hire" onClick={onFreeAgents} className="shrink-0 rounded-lg bg-sky-400 px-3 py-1.5 text-xs font-black text-neutral-950 hover:bg-sky-300">
              Free agents →
            </button>
          )}
        </div>
      )}

      {calls > 0 && (
        <button
          type="button"
          data-testid="calls-banner"
          onClick={onShowPrep}
          className="mb-4 flex w-full items-center justify-between rounded-xl border-2 border-neutral-950 bg-amber-500 px-4 py-2.5 text-left text-sm font-bold text-neutral-950 shadow-[3px_3px_0_#000] hover:bg-amber-400"
        >
          <span>⚠ {calls === 1 ? 'A call is' : `${calls} calls are`} waiting on you before the show can run.</span>
          <span>Answer on Show prep →</span>
        </button>
      )}

      <CardBuilder onSetUpMatch={(i) => onOpenSlot(i, new Set(world.currentCard[i]!.participants.map((p) => p.side)).size >= 2)} />
    </div>
  );
}
