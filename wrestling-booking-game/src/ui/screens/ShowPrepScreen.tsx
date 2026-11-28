// Show prep — everything about tonight that is not who wrestles whom.
//
// The card itself moved to its own screen (ui/card/CardBuilder.tsx), a drag
// board with the roster down both sides. What is left is the rest of the
// night's paperwork: the calls that stop the show until they are answered,
// the official for the night, the vignettes, what everybody left off the card
// does with their week, and the notices (a cup invite, a supershow offer, a
// bidding war, live stories, what the crowd wants, belts on the clock) in a
// right-hand rail. Most weeks it is a glance and "Run the show".

import { useMemo } from 'react';
import { useGameStore } from '../../state/store';
import { usePref } from '../components/Hint';
import { signedReferees, sharpnessLabel, refereeGrade, isAvailable } from '../../engine/sim/referees';
import {
  bigShowName,
  houseShowsThisWeek,
  isBigShowWeek,
  scheduleOf,
  weeksUntilBigShow,
} from '../../engine/world/schedule';
import { holidayForWeek, seasonForWeek, weeksUntilHoliday, SEASON_LABELS } from '../../engine/world/seasons';
import { VignettePanel } from '../components/VignettePanel';
import { ASSIGNMENTS, assignmentOf } from '../../engine/career/assignment';
import { leaveStatusLine } from '../../engine/career/onOurWatch';
import { isSuspended } from '../../engine/career/discipline';
import type { Wrestler, Referee } from '../../engine/types';
import { defenceWatch } from '../../engine/world/titleDefence';
import { fanDemands } from '../../engine/world/fanDemand';
import { recallBookings } from '../../engine/sim/freshness';
import { promotionTheme } from '../components/chrome';
import { DialogueCard } from '../dialogue/DialogueCard';
import type { WeatherCallOptionId } from '../../data/weatherCalls';
import { RING_CALL_OPTIONS, type RingCallOptionId } from '../../engine/world/ringCall';
import { TRUCK_CALL_OPTIONS, type TruckCallOptionId } from '../../engine/world/truckBreakdown';
import { NO_SHOW_CALL_OPTIONS, type NoShowChoiceId } from '../../engine/world/noShowCall';
import { Stories } from '../components/Stories';
import { ThisWeekStrip } from '../components/CalendarStrip';
import { BiddingWarPanel } from '../components/BiddingWar';
import { SupershowPanel } from '../components/Supershow';
import { CupPanel } from '../components/Cup';
import { refereeSharpnessTone } from './segmentSummary';

export function ShowPrepScreen({
  onRunShow,
  onBackToCard,
  onWatchSpecial,
}: {
  onRunShow: () => void;
  onBackToCard: () => void;
  /** Play back a match from the last joint show or tournament. */
  onWatchSpecial?: (special: { kind: 'supershow' | 'cup' | 'breakfast'; index: number }) => void;
}) {
  const world = useGameStore((s) => s.world);
  const setDefaultReferee = useGameStore((s) => s.setDefaultReferee);
  const spreadCrew = useGameStore((s) => s.spreadOfficialsAcrossCard);
  const answerWeatherCall = useGameStore((s) => s.answerWeatherCall);
  const answerRingCall = useGameStore((s) => s.answerRingCall);
  const answerTruckCall = useGameStore((s) => s.answerTruckCall);
  const answerNoShowCall = useGameStore((s) => s.answerNoShowCall);

  // The officials under contract, best first. Fatigue is per night, so this
  // list is also the crew rota — who has worked what, and who is left.
  const crew = useMemo(() => (world ? signedReferees(world.referees, world.promotion.id) : []), [world]);

  if (!world) return null;

  const filledSegments = world.currentCard.filter((s) => new Set(s.participants.map((p) => p.side)).size >= 2).length;

  // What tonight is, and what is coming — a weekly grind needs something to
  // build towards or it is just a grind.
  const schedule = scheduleOf(world.promotion, world.settings);
  const tonightIsPPV = isBigShowWeek(world.week, schedule, world.settings);
  const tonightsName = bigShowName(world.week, schedule, world.settings);
  const weeksToPPV = weeksUntilBigShow(world.week, schedule, world.settings);
  const nextName = bigShowName(world.week + weeksToPPV, schedule, world.settings);
  const televisedShow = schedule.shows.find((show) => show.televised);
  const roadShows = houseShowsThisWeek(world.week, schedule, world.settings);
  const tonightsImpromptu = (world.impromptuShows ?? []).filter((sh) => sh.week === world.week);
  const call = world.pendingWeatherCall;
  const ringCall = world.pendingRingCall;
  const truckCall = world.pendingTruckCall;
  const noShowCall = world.pendingNoShowCall;
  const tonightsHoliday = holidayForWeek(world.week);
  const nextHoliday = weeksUntilHoliday(world.week);
  const season = SEASON_LABELS[seasonForWeek(world.week)];
  // "Run the show" is the one primary action in the game; it wears the
  // company's own colour rather than a generic green.
  const theme = promotionTheme(world.promotion.identity);

  const bookedIds = new Set(world.currentCard.flatMap((s) => s.participants.map((p) => p.wrestlerId)));

  return (
    <div className="p-6 text-neutral-100">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {tonightIsPPV ? (
            <>
              <div className="text-[10px] uppercase tracking-wide text-amber-500">Pay-per-view</div>
              <h1 className="font-display text-4xl uppercase italic leading-none text-amber-300">{tonightsName ?? 'The big one'}</h1>
            </>
          ) : (
            <>
              {/* The show has a name and a night. "This week's card" is what a
                  spreadsheet calls it; a promotion calls it Monday Night
                  Havoc. See engine/world/schedule.ts. */}
              <div className="text-[10px] uppercase tracking-wide text-neutral-500">
                Show prep · {televisedShow?.day ?? 'Tonight'}
              </div>
              <h1 className="font-display text-4xl uppercase italic leading-none">{televisedShow?.name ?? "This week's card"}</h1>
            </>
          )}
          {tonightsHoliday && (
            <div className="text-[11px] font-medium text-amber-300">
              {tonightsHoliday.name} — {tonightsHoliday.blurb}
            </div>
          )}
          <p className="text-xs text-neutral-500">
            {filledSegments} of {world.currentCard.length} segments booked
            <span className="text-neutral-600"> · {season}</span>
            {!tonightsHoliday && nextHoliday && nextHoliday.weeksAway <= 6 && (
              <span className="text-neutral-600">
                {' '}
                · {nextHoliday.holiday.name} in {nextHoliday.weeksAway}{' '}
                {nextHoliday.weeksAway === 1 ? 'week' : 'weeks'}
              </span>
            )}
            {!tonightIsPPV && weeksToPPV > 0 && (
              <span className="text-neutral-600">
                {' '}
                · {nextName ?? 'the next pay-per-view'} in {weeksToPPV} {weeksToPPV === 1 ? 'week' : 'weeks'}
              </span>
            )}
          </p>
          {tonightsImpromptu.map((extra) => (
            <p key={extra.id} className="text-[11px] font-medium text-violet-300">
              {extra.name} ({extra.day}) — {extra.kind === 'memorial' ? 'the gate goes to the family' : 'nobody is being paid'}
            </p>
          ))}
          {roadShows.length > 0 && (
            <p className="text-[11px] text-neutral-600">
              Also on the road: {roadShows.map((show) => `${show.name} (${show.day})`).join(', ')}
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            data-testid="back-to-card"
            onClick={onBackToCard}
            className="rounded-lg border-2 border-neutral-950 bg-neutral-800 px-3 py-2 text-xs font-semibold text-neutral-200 shadow-[3px_3px_0_#000] hover:bg-neutral-700"
          >
            ← Back to the card
          </button>
          <button
            type="button"
            onClick={onRunShow}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${theme.action}`}
          >
            Run the show
          </button>
        </div>
      </div>

      {/* The call on the weather. This is the one thing in the game that
          stops the week: the show does not resolve until it is answered,
          because deciding whether to run it *is* running it. */}
      {call && (
        <DialogueCard
          speaker={{ kind: 'narrator' }}
          speakerName={`${call.eventName} — ${call.territoryName}`}
          body={call.warning}
          subtext={call.forecast}
          choices={call.options.map((o) => ({ id: o.id, label: o.label, gains: o.gains, costs: o.costs }))}
          onChoose={(optionId) => answerWeatherCall(optionId as WeatherCallOptionId)}
          theme={theme}
          promotionName={world.promotion.name}
        />
      )}

      {/* The ring gives out — checked before weather, so if both are somehow
          in play the same night, this is the one the promoter answers first. */}
      {ringCall && (
        <DialogueCard
          speaker={{ kind: 'narrator' }}
          speakerName={`The ring in ${ringCall.territoryName}`}
          body={ringCall.warning}
          choices={RING_CALL_OPTIONS.map((o) => ({ id: o.id, label: o.label, gains: o.gains, costs: o.costs }))}
          onChoose={(optionId) => answerRingCall(optionId as RingCallOptionId)}
          theme={theme}
          promotionName={world.promotion.name}
        />
      )}

      {/* The truck never showed — checked before the ring, so it is the one
          the promoter answers first if both are somehow in play. */}
      {truckCall && (
        <DialogueCard
          speaker={{ kind: 'narrator' }}
          speakerName={`The equipment truck for ${truckCall.territoryName}`}
          body={truckCall.warning}
          choices={TRUCK_CALL_OPTIONS.map((o) => ({ id: o.id, label: o.label, gains: o.gains, costs: o.costs }))}
          onChoose={(optionId) => answerTruckCall(optionId as TruckCallOptionId)}
          theme={theme}
          promotionName={world.promotion.name}
        />
      )}

      {noShowCall && (
        <DialogueCard
          speaker={{ kind: 'narrator' }}
          speakerName={`${noShowCall.absentName} never made the building`}
          body={noShowCall.warning}
          choices={NO_SHOW_CALL_OPTIONS.map((o) => ({
            id: o.id,
            label: o.label,
            gains: o.gains,
            costs: o.costs,
            disabled: o.id === 'mysteryOpponent' && !noShowCall.suggestedReplacementId,
          }))}
          onChoose={(optionId) => answerNoShowCall(optionId as NoShowChoiceId)}
          theme={theme}
          promotionName={world.promotion.name}
        />
      )}

      <div className="grid grid-cols-[1fr_320px] gap-6">
        <div className="min-w-0">
          {/* The card's official. Boxing does it this way: one referee named
              for the night, and the good one saved for the fights that
              matter. */}
          <div className="mb-4 rounded border border-neutral-800 bg-neutral-900 p-3">
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <span className="text-[11px] uppercase tracking-wide text-neutral-500">Official for the night</span>
              {crew.length > 1 ? (
                <button
                  type="button"
                  data-testid="spread-officials"
                  onClick={spreadCrew}
                  className="rounded bg-neutral-800 px-2 py-1 text-[10px] text-neutral-300 hover:bg-neutral-700"
                  title="Share the card out — best official on the main event, nobody worked into the ground"
                >
                  Share out the card
                </button>
              ) : (
                <span className="text-[10px] text-neutral-600">Any match can name somebody else</span>
              )}
            </div>
            {crew.length === 0 ? (
              <p className="text-[11px] text-amber-400">
                Not one official is under contract. One of the boys will have to count every single match, and every
                last one of them has their own idea about who should win. Sign an official in the office.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1">
                {crew.map((referee: Referee) => {
                  const hurt = !isAvailable(referee);
                  return (
                    <button
                      key={referee.id}
                      type="button"
                      data-testid={`card-referee-${referee.id}`}
                      disabled={hurt}
                      onClick={() => setDefaultReferee(referee.id)}
                      title={`${referee.blurb} — ${refereeGrade(referee)}`}
                      className={`rounded px-2 py-1 text-[11px] ${
                        hurt
                          ? 'cursor-not-allowed bg-neutral-900 text-neutral-700'
                          : world.defaultRefereeId === referee.id
                            ? 'bg-emerald-600 text-white'
                            : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                      }`}
                    >
                      {referee.name}
                      <span className={`ml-1 ${hurt ? 'text-neutral-700' : refereeSharpnessTone(referee)}`}>
                        {hurt ? 'injured' : sharpnessLabel(referee)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <VignettePanel />

          {/* And what everybody who is not on it does instead. Here rather
              than on the roster page because it is the same decision, made at
              the same moment: these are exactly the people you have just
              finished leaving off, and the answer can be different next
              week. */}
          <RestOfTheWeek bookedIds={bookedIds} />
        </div>

        {/* The right rail — every notice that competed for attention above
            the card on a phone screen now lives beside it instead. Each of
            these already returns null when nothing's relevant, so most weeks
            this rail simply isn't there. */}
        <div className="flex flex-col gap-3">
          <ThisWeekStrip />
          <BreakfastBeltPanel onWatch={onWatchSpecial && ((index) => onWatchSpecial({ kind: 'breakfast', index }))} />
          <CupPanel onWatch={onWatchSpecial && ((index) => onWatchSpecial({ kind: 'cup', index }))} />
          <SupershowPanel onWatch={onWatchSpecial && ((index) => onWatchSpecial({ kind: 'supershow', index }))} />
          <BiddingWarPanel />
          <Stories />
          <FactionDestroyerPanel />
          <WhatTheyWant />
          <BeltsOnTheClock />
        </div>
      </div>
    </div>
  );
}

function RestOfTheWeek({ bookedIds }: { bookedIds: Set<string> }) {
  const world = useGameStore((s) => s.world)!;
  const setAssignment = useGameStore((s) => s.setAssignment);

  const roster = world.promotion.rosterIds
    .map((id) => world.wrestlers[id])
    .filter((w): w is Wrestler => Boolean(w) && !w!.deceased && w!.role === 'wrestler');

  const off = roster.filter((w) => !bookedIds.has(w.id));
  if (off.length === 0) return null;

  const sidelined = (w: Wrestler): string | null => {
    if (w.injury) return `Out ${w.injury.weeksRemaining} ${w.injury.weeksRemaining === 1 ? 'week' : 'weeks'}`;
    if (w.leave) return leaveStatusLine(w.leave);
    if (w.vignette) return `Filming vignettes — ${w.vignette.weeksRemaining} more ${w.vignette.weeksRemaining === 1 ? 'week' : 'weeks'}`;
    if (isSuspended(w.discipline, world.week)) return 'Suspended';
    return null;
  };

  const free = off.filter((w) => !sidelined(w));
  const out = off.filter((w) => sidelined(w));

  return (
    <details className="mt-4 rounded-lg border border-neutral-800 bg-neutral-900/60" data-testid="rest-of-week">
      <summary className="cursor-pointer px-2.5 py-2 text-[11px] text-neutral-300">
        The rest of the week — {free.length} not on the card
      </summary>

      <div className="grid grid-cols-2 gap-1 px-2.5 pb-2.5 xl:grid-cols-3">
        {free.map((w) => {
          const doing = assignmentOf(w, world.settings);
          const pinned = Boolean(w.assignment && w.assignment !== 'auto');
          return (
            <div key={w.id} className="rounded border border-neutral-800 bg-neutral-950/50 p-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[11px] font-medium text-neutral-200">{w.name}</span>
                <span className="shrink-0 text-[10px] text-neutral-600">{pinned ? 'your call' : 'office'}</span>
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {ASSIGNMENTS.map((option) => {
                  const on = doing === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      data-testid={`week-${w.id}-${option.id}`}
                      title={option.blurb}
                      onClick={() => setAssignment(w.id, pinned && on ? 'auto' : option.id)}
                      className={`rounded px-1.5 py-0.5 text-[10px] ${
                        on
                          ? pinned
                            ? 'bg-sky-700 text-white'
                            : 'bg-sky-950 text-sky-300'
                          : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'
                      }`}
                    >
                      {option.name}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Nothing to decide about these, and §0 says the page still has to
            say why they are here rather than leaving a gap. */}
        {out.map((w) => (
          <div key={w.id} className="flex items-baseline justify-between gap-2 px-1.5 py-1 text-[10px]">
            <span className="truncate text-neutral-500">{w.name}</span>
            <span className="shrink-0 text-rose-400/80">{sidelined(w)}</span>
          </div>
        ))}
      </div>
    </details>
  );
}

/**
 * Which belts are running out of time, on the screen where you would do
 * something about it.
 *
 * This is information, not advice. It says the deadline and whose belt it is;
 * it does not say to book the match, and there is nothing stopping the player
 * ignoring it and losing the title. A deadline you cannot see is a hidden
 * rule rather than a difficulty — see engine/world/titleDefence.ts.
 */

/**
 * The Faction Destroyer countdown — the explicit ask was "a counter... on
 * each card that tells them how many left." Shows while a story is active
 * and not yet scheduled; once the match is forced onto the main event slot,
 * the card itself already says so (see SlotCard's locked state above), so
 * this switches to a plain confirmation instead of a countdown that's stuck
 * at zero.
 */
function FactionDestroyerPanel() {
  const world = useGameStore((s) => s.world);
  if (!world?.factionDestroyer) return null;
  const story = world.factionDestroyer;

  return (
    <div className="rounded-lg border border-rose-900/60 bg-rose-950/20 p-2.5" data-testid="faction-destroyer-panel">
      <div className="text-[10px] uppercase tracking-wider text-rose-400">
        {story.matchScheduledForWeek !== null ? 'Faction Destroyer' : 'Faction Destroyer building'}
      </div>
      <div className="mt-1 text-[11px] leading-snug text-neutral-300">
        {story.stableAName} vs. {story.stableBName}
        {story.matchScheduledForWeek !== null ? (
          <> headlines this show. No rules, no time limit — it's over when one side has nobody left.</>
        ) : (
          <>
            {' — '}
            <span className="font-semibold text-rose-300">
              {story.weeksRemaining} {story.weeksRemaining === 1 ? 'week' : 'weeks'} left
            </span>
            . A member of either side needs to work every week, or the clock simply doesn't move.
          </>
        )}
      </div>
    </div>
  );
}

function BeltsOnTheClock() {
  const world = useGameStore((s) => s.world);
  if (!world) return null;
  const watch = defenceWatch(world.titles, world.promotion.id, world.week, world.settings);
  if (watch.length === 0) return null;

  return (
    <div className="rounded-lg border border-amber-900/60 bg-amber-950/20 p-2.5" data-testid="belts-on-the-clock">
      <div className="text-[10px] uppercase tracking-wider text-amber-500">On the clock</div>
      <ul className="mt-1 flex flex-col gap-0.5">
        {watch.map((item) => {
          const holders = item.holderIds
            .map((id) => world.wrestlers[id]?.name)
            .filter(Boolean)
            .join(' & ');
          return (
            <li key={item.titleId} className="text-[11px] leading-snug">
              <span className={item.status === 'finalWarning' ? 'font-semibold text-amber-200' : 'text-neutral-300'}>
                {item.titleName}
              </span>
              <span className="text-neutral-500">
                {' — '}
                {holders || 'vacant'}
                {', '}
                {item.weeksLeft <= 1
                  ? 'defend it this week or the company takes it back'
                  : `${item.weeksLeft} weeks to defend it`}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * What the audience is asking for, on the screen where you would give it to
 * them.
 *
 * Information, not advice — the same line the defence clock walks. It says
 * what they want; it does not say to book it, and the game will happily let
 * you ignore the lot. The entry that names somebody on a rival's roster is
 * the one worth reading twice: that is where a secret signing starts.
 */
function WhatTheyWant() {
  const world = useGameStore((s) => s.world);
  if (!world) return null;

  const demands = fanDemands({
    wrestlers: Object.values(world.wrestlers).filter((w): w is Wrestler => Boolean(w)),
    playerRosterIds: world.promotion.rosterIds,
    titles: world.titles,
    rivalries: world.rivalries,
    memory: recallBookings(world.showHistory, world.week, world.settings),
    currentWeek: world.week,
    playerPromotionId: world.promotion.id,
    settings: world.settings,
  });
  if (demands.length === 0) return null;

  return (
    <details className="rounded-lg border border-sky-900/50 bg-sky-950/20" data-testid="fan-demands">
      <summary className="cursor-pointer px-2.5 py-2 text-[11px] text-sky-300">
        What they want to see ({demands.length})
      </summary>
      <ul className="flex flex-col gap-1 px-2.5 pb-2.5">
        {demands.map((demand) => (
          <li key={demand.id} className="text-[11px] leading-snug text-neutral-300">
            <span className={demand.kind === 'enoughOfHim' ? 'text-rose-300' : 'text-neutral-300'}>{demand.text}</span>
            {demand.signableFrom && <span className="ml-1 text-amber-400">That deal is nearly up — see The quiet business.</span>}
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * How the screen works, the first week only.
 *
 * DESIGN: this explains the interface and nothing else. It says where to
 * click to book a match; it does not say who to book, or that an empty slot
 * is a bad idea. The game never warns the player before a bad decision, and
 * a guide that did would be a way round that rule.
 */
export function FirstWeekGuide() {
  const [dismissed, setDismissed] = usePref('guide.firstWeek');
  if (dismissed) return null;
  const steps: [string, string][] = [
    ['Pick a match', 'Click one of tonight\u2019s matches, then click or drag people from either side into its spaces. Drag a face away to move, swap or take them off.'],
    ['Or fill it in one go', '\u201cFill the card\u201d books whatever is still empty. You can change any of it afterwards.'],
    ['Show prep, then run it', 'Show prep has the officials, the calls and everybody else\u2019s week. \u201cRun the show\u201d plays the whole night.'],
    ['Then read the results', 'Every match gets a write-up, and a Watch button to see it played out.'],
  ];
  return (
    <div data-testid="first-week-guide" className="mb-4 rounded-lg border border-sky-800/70 bg-sky-950/30 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">Your first week — how this screen works</span>
        <button type="button" onClick={() => setDismissed(true)} className="rounded bg-neutral-800 px-2 py-0.5 text-[11px] font-medium text-neutral-300 hover:bg-neutral-700">
          Got it
        </button>
      </div>
      <ol className="grid gap-2 sm:grid-cols-4">
        {steps.map(([title, body], i) => (
          <li key={title} className="rounded border border-neutral-800 bg-neutral-950/60 p-2">
            <div className="text-xs font-semibold text-neutral-100">
              <span className="mr-1.5 text-sky-400">{i + 1}</span>
              {title}
            </div>
            <p className="mt-0.5 text-[11px] leading-snug text-neutral-400">{body}</p>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-[11px] text-neutral-500">The strip across the top of every screen shows where you are in the week. Everything else in the sidebar can wait.</p>
    </div>
  );
}

/**
 * The sponsor's tournament, for a week or two after it ran: each bout can be
 * watched from the same record as any other match.
 */
function BreakfastBeltPanel({ onWatch }: { onWatch?: (boutIndex: number) => void }) {
  const world = useGameStore((s) => s.world);
  const run = world?.breakfastBeltRun ?? null;
  if (!world || !run || world.week - run.week > 2) return null;
  const champion = world.wrestlers[run.bouts[run.bouts.length - 1]?.winnerId ?? ''];
  const nameOf = (id: string) => world.wrestlers[id]?.name ?? 'somebody';
  return (
    <div className="mb-3 rounded border border-amber-800/70 bg-amber-950/20 p-3" data-testid="breakfast-panel">
      <div className="text-[10px] uppercase tracking-wide text-amber-400/80">The sponsor&apos;s tournament</div>
      <h2 className="mt-0.5 text-sm font-semibold text-amber-200">{champion ? `${champion.name} took the Breakfast Belt` : 'The Breakfast Belt'}</h2>
      <ol className="mt-2 space-y-1">
        {run.bouts.map((bout, index) => (
          <li key={`${bout.round}-${index}`} className="flex items-center justify-between gap-2 text-[11px]">
            <span className="truncate text-neutral-300">
              <span className="text-neutral-500">{bout.roundLabel}: </span>
              {nameOf(bout.winnerId)} <span className="text-neutral-600">def.</span> {nameOf(bout.winnerId === bout.aId ? bout.bId : bout.aId)}
            </span>
            {onWatch && (
              <button type="button" data-testid={`watch-breakfast-${index}`} onClick={() => onWatch(index)} className="shrink-0 rounded bg-neutral-800 px-1.5 text-[10px] text-neutral-200 hover:bg-neutral-700">
                Watch
              </button>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
