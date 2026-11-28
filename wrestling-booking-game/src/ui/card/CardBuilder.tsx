// The card, built by hand: the men down the left, the women down the right,
// tonight's show in the middle.
//
// Pick a match (click it), then drag people into its spaces — or just click
// them, and they drop into the next open one. Every match is drawn in its
// format ("1 of 4", "2 of 4"...), with each person's face and name once they
// are in it. Anybody already on the card is struck through in the lists, so
// the card and the roster can be read against each other at a glance.
//
// Moving is the same gesture as booking: drag a face to another space (in
// this match or any other) and the two swap; drag it back onto either list
// and they come off the card. Talking slots and dark matches take people the
// same way. Nothing here decides anything — every drop is one of the store's
// own card actions, the same ones the older pick-a-slot screen used, and the
// simulation reads the people, never the format (data/matchFormats.ts).

import { useMemo, useState } from 'react';
import { useGameStore } from '../../state/store';
import { MATCH_FORMATS, formatOf, spotsOf } from '../../data/matchFormats';
import { promoTopicById, PROMO_TOPICS } from '../../data/promoTopics';
import { confrontationById } from '../../data/confrontations';
import { titlesOf } from '../../data/titles';
import { alignmentLabel } from '../../engine/career/scouting';
import { billedAs } from '../../engine/generate/nickname';
import { PaperDoll, lookSubjectOf } from '../paperdoll/PaperDoll';
import { TitleShowcase } from '../match/Belt';
import { HeatBadge, Odds } from '../components/display';
import { offeredConfrontations } from '../components/PromoSlots';
import { Select } from '../components/Select';
import { slotLabel } from '../cardLabels';
import { summarizeSegment } from '../screens/segmentSummary';
import type { Id, MatchFormatId, Segment, Wrestler } from '../../engine/types';

const DISPLAY = { fontFamily: 'Impact, Haettenschweiler, "Arial Narrow Bold", "Franklin Gothic Heavy", "Arial Black", sans-serif' };

/** Where a person is, or is going. */
export type Where =
  | { kind: 'roster' }
  | { kind: 'match'; slot: number; side: number }
  | { kind: 'dark'; slot: number; side: number }
  | { kind: 'talk'; slot: number; role: TalkRole };
type TalkRole = 'speaker' | 'target' | 'opposite' | 'third';

/** What the builder has picked to click people into. */
type Picked = { kind: 'match' | 'dark' | 'talk'; slot: number } | null;

const MIME = 'application/x-wrestler';

interface Payload {
  wrestlerId: Id;
  from: Where;
}

function readPayload(e: React.DragEvent): Payload | null {
  try {
    const raw = e.dataTransfer.getData(MIME);
    return raw ? (JSON.parse(raw) as Payload) : null;
  } catch {
    return null;
  }
}

function dragProps(payload: Payload, disabled = false) {
  if (disabled) return {};
  return {
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.setData(MIME, JSON.stringify(payload));
      e.dataTransfer.effectAllowed = 'move';
    },
  };
}

/** A drop target: highlights while something is held over it, and hands the payload over on drop. */
function useDrop(onDrop: (p: Payload) => void, disabled = false) {
  const [over, setOver] = useState(false);
  if (disabled) return { over: false, props: {} };
  return {
    over,
    props: {
      onDragOver: (e: React.DragEvent) => {
        if (!e.dataTransfer.types.includes(MIME)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (!over) setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        setOver(false);
        const p = readPayload(e);
        if (p) onDrop(p);
      },
    },
  };
}

/** The card's own moves, built from the store's actions: take somebody out of a place, put them in one, and the two together. */
function useCardMoves() {
  const world = useGameStore((s) => s.world)!;
  const setParticipant = useGameStore((s) => s.setSegmentParticipant);
  const removeParticipant = useGameStore((s) => s.removeSegmentParticipant);
  const setDark = useGameStore((s) => s.setDarkMatchParticipant);
  const removeDark = useGameStore((s) => s.removeDarkMatchParticipant);
  const setPromo = useGameStore((s) => s.setPromo);
  const setConfrontation = useGameStore((s) => s.setConfrontation);

  const take = (id: Id, from: Where) => {
    if (from.kind === 'match') removeParticipant(from.slot, id);
    else if (from.kind === 'dark') removeDark(from.slot, id);
    else if (from.kind === 'talk') {
      if (from.role === 'speaker') setPromo(from.slot, { speakerId: null });
      else if (from.role === 'target') setPromo(from.slot, { targetId: null });
      else if (from.role === 'opposite') setConfrontation(from.slot, { oppositeId: null });
      else setConfrontation(from.slot, { thirdId: null });
    }
  };
  const put = (id: Id, to: Where) => {
    if (to.kind === 'match') setParticipant(to.slot, id, to.side);
    else if (to.kind === 'dark') setDark(to.slot, id, to.side);
    else if (to.kind === 'talk') {
      if (to.role === 'speaker') setPromo(to.slot, { speakerId: id });
      else if (to.role === 'target') setPromo(to.slot, { targetId: id });
      else if (to.role === 'opposite') setConfrontation(to.slot, { oppositeId: id });
      else setConfrontation(to.slot, { thirdId: id });
    }
  };
  /** Where somebody is wrestling tonight, if anywhere: a person is in one match at a time. */
  const bookedAt = (id: Id): Where | null => {
    for (const s of world.currentCard) {
      const p = s.participants.find((x) => x.wrestlerId === id);
      if (p) return { kind: 'match', slot: s.slot, side: p.side };
    }
    for (let i = 0; i < world.currentDarkMatches.length; i++) {
      const p = world.currentDarkMatches[i]!.participants.find((x) => x.wrestlerId === id);
      if (p) return { kind: 'dark', slot: i, side: p.side };
    }
    return null;
  };
  /**
   * Put `id` at `to`. Whoever was standing there goes to where `id` came
   * from (a swap) — or, if `id` came off a list, back to the roster.
   */
  const place = (id: Id, from: Where, to: Where, occupant: Id | null) => {
    if (occupant === id) return;
    let source = from;
    // Dragged off a list but already wrestling somewhere: that is a move.
    if (source.kind === 'roster' && to.kind !== 'talk') source = bookedAt(id) ?? source;
    if (source.kind !== 'roster') take(id, source);
    if (occupant) {
      take(occupant, to);
      if (source.kind !== 'roster') put(occupant, source);
    }
    put(id, to);
  };
  return { take, put, place, bookedAt };
}

// ---------------------------------------------------------------- pieces --

/** One person standing in a space: face, name, and a ✕ to send them back. Drag it anywhere. */
function Occupant({ w, from, onRemove, compact = false }: { w: Wrestler; from: Where; onRemove: () => void; compact?: boolean }) {
  return (
    <div
      {...dragProps({ wrestlerId: w.id, from })}
      data-testid={`spot-person-${w.id}`}
      className="group flex min-w-0 cursor-grab items-center gap-2 rounded-lg bg-neutral-900 px-1.5 py-1 ring-1 ring-neutral-700 active:cursor-grabbing"
      title={`${w.name} — drag to move or swap, or back to a list to take them off`}
    >
      <span className="shrink-0 overflow-hidden rounded-md">
        <PaperDoll photoDataUrl={w.photoDataUrl} name={w.name} lookSubject={lookSubjectOf(w)} size={compact ? 'tiny' : 'thumb'} />
      </span>
      <span className={`min-w-0 flex-1 truncate font-semibold ${compact ? 'text-[11px]' : 'text-[13px]'}`}>{billedAs(w)}</span>
      <button
        type="button"
        aria-label={`Take ${w.name} off`}
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        className="shrink-0 rounded px-1 text-neutral-500 opacity-60 hover:bg-rose-950 hover:text-rose-300 group-hover:opacity-100"
      >
        ✕
      </button>
    </div>
  );
}

/** A space in a match, talk or dark slot: empty ("2 of 4"), or somebody in it. */
function Space({
  to,
  occupant,
  label,
  disabled,
  testId,
  compact,
}: {
  to: Where;
  occupant: Wrestler | null;
  label: string;
  disabled?: boolean;
  testId: string;
  compact?: boolean;
}) {
  const moves = useCardMoves();
  const drop = useDrop((p) => moves.place(p.wrestlerId, p.from, to, occupant?.id ?? null), disabled);
  return (
    <div
      {...drop.props}
      data-testid={testId}
      className={`min-w-0 rounded-lg transition ${drop.over ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-neutral-950' : ''}`}
    >
      {occupant ? (
        <Occupant w={occupant} from={to} onRemove={() => moves.take(occupant.id, to)} compact={compact} />
      ) : (
        <div
          className={`flex items-center justify-center rounded-lg border-2 border-dashed px-2 text-center font-semibold text-neutral-500 ${
            compact ? 'h-8 text-[10px]' : 'h-[52px] text-xs'
          } ${drop.over ? 'border-amber-400 bg-amber-400/10 text-amber-200' : 'border-neutral-700'}`}
        >
          {label}
        </div>
      )}
    </div>
  );
}

/** Champions, across the top: every belt you own and who has it. Their faces drag onto the card like anybody's. */
function ChampionsStrip() {
  const world = useGameStore((s) => s.world)!;
  const belts = titlesOf(world.titles, world.promotion.id).filter((t) => !t.retiredWeek);
  if (belts.length === 0) return null;
  return (
    <section data-testid="champions-strip" className="mb-4 rounded-2xl border-2 border-neutral-950 bg-gradient-to-r from-amber-950/70 via-neutral-900 to-amber-950/70 p-3 shadow-[4px_4px_0_#000]">
      <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300/80">Your champions</div>
      <div className="flex gap-3 overflow-x-auto pb-1">
        {belts.map((belt) => {
          const holders = belt.currentHolderIds.map((id) => world.wrestlers[id]).filter((w): w is Wrestler => Boolean(w));
          return (
            <div key={belt.id} className="flex min-w-[220px] items-center gap-2 rounded-xl bg-black/40 p-2 ring-1 ring-amber-900/60">
              <div className="w-20 shrink-0">
                <TitleShowcase look={belt} className="w-full" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11px] font-semibold text-amber-200" title={belt.name}>
                  {belt.name}
                </div>
                {holders.length === 0 ? (
                  <div className="text-[11px] text-neutral-500">Vacant</div>
                ) : (
                  <div className="mt-0.5 flex flex-wrap gap-1">
                    {holders.map((w) => (
                      <span
                        key={w.id}
                        {...dragProps({ wrestlerId: w.id, from: { kind: 'roster' } })}
                        className="flex cursor-grab items-center gap-1 rounded-full bg-neutral-900 py-0.5 pl-0.5 pr-2 ring-1 ring-neutral-700"
                        title={`${w.name} — drag onto the card`}
                      >
                        <PaperDoll photoDataUrl={w.photoDataUrl} name={w.name} lookSubject={lookSubjectOf(w)} size="tiny" className="rounded-full" />
                        <span className="max-w-[8rem] truncate text-[11px]">{billedAs(w)}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** One side's list: the men, or the women. Struck through once they are on the card. Drop a face here to take them off. */
function RosterRail({
  title,
  people,
  booked,
  onClickPerson,
  testId,
}: {
  title: string;
  people: Wrestler[];
  booked: Map<Id, string>;
  onClickPerson: (w: Wrestler) => void;
  testId: string;
}) {
  const moves = useCardMoves();
  const [query, setQuery] = useState('');
  const drop = useDrop((p) => {
    if (p.from.kind !== 'roster') moves.take(p.wrestlerId, p.from);
  });
  const shown = people
    .filter((w) => !query || billedAs(w).toLowerCase().includes(query.toLowerCase()) || w.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => Number(booked.has(a.id)) - Number(booked.has(b.id)) || b.popularity - a.popularity);
  return (
    <aside
      {...drop.props}
      data-testid={testId}
      className={`flex max-h-[calc(100vh-15rem)] min-h-[420px] flex-col rounded-2xl border-2 border-neutral-950 bg-neutral-900/85 shadow-[4px_4px_0_#000] transition lg:sticky lg:top-4 ${
        drop.over ? 'ring-2 ring-rose-400' : ''
      }`}
    >
      <div className="border-b border-neutral-800 p-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-black uppercase italic" style={DISPLAY}>
            {title}
          </h2>
          <span className="text-[11px] text-neutral-500">
            {people.filter((w) => !booked.has(w.id)).length} free · {people.length}
          </span>
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find…"
          className="mt-2 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-2 py-1.5 text-xs placeholder:text-neutral-600"
        />
        {drop.over && <div className="mt-2 text-center text-[11px] font-semibold text-rose-300">Drop to take them off the card</div>}
      </div>
      <ul className="flex-1 overflow-y-auto p-2">
        {shown.map((w) => {
          const at = booked.get(w.id);
          const frozen = Boolean(w.paperworkFrozen);
          const align = alignmentLabel(w.alignment);
          return (
            <li key={w.id}>
              <button
                type="button"
                {...dragProps({ wrestlerId: w.id, from: { kind: 'roster' } }, frozen)}
                data-testid={`rail-${w.id}`}
                disabled={frozen}
                onClick={() => onClickPerson(w)}
                title={frozen ? 'Papers held up — cannot work' : at ? `On the card: ${at}. Drag to move them.` : 'Click to add to the picked match, or drag onto a space'}
                className={`mb-1 flex w-full items-center gap-2 rounded-lg p-1.5 text-left transition ${
                  at ? 'opacity-45' : 'hover:bg-neutral-800'
                } ${frozen ? 'cursor-not-allowed opacity-35' : 'cursor-grab'}`}
              >
                <span className="relative shrink-0 overflow-hidden rounded-md">
                  <PaperDoll photoDataUrl={w.photoDataUrl} name={w.name} lookSubject={lookSubjectOf(w)} size="thumb" />
                  {w.injury && <span className="absolute right-0 top-0 rounded-bl bg-rose-600 px-0.5 text-[9px] font-black text-white">✚</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[13px] font-semibold ${at ? 'line-through decoration-2 decoration-rose-400' : ''}`}>{billedAs(w)}</span>
                  <span className="block truncate text-[10px] text-neutral-500">
                    <span className={align === 'Face' ? 'text-sky-400' : align === 'Heel' ? 'text-rose-400' : 'text-amber-400'}>{align}</span>
                    {at ? <span> · {at}</span> : w.injury ? <span className="text-rose-400"> · hurt</span> : null}
                    {frozen && <span> · papers held up</span>}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

// ---------------------------------------------------------------- tiles --

function MatchTile({
  segment,
  index,
  total,
  picked,
  onPick,
  onSetUp,
}: {
  segment: Segment;
  index: number;
  total: number;
  picked: boolean;
  onPick: () => void;
  onSetUp: () => void;
}) {
  const world = useGameStore((s) => s.world)!;
  const setFormat = useGameStore((s) => s.setSegmentFormat);
  const locked = segment.systemForced === 'factionDestroyer';
  const format = formatOf(segment);
  const spots = spotsOf(segment);
  const roster = useMemo(() => world.promotion.rosterIds.map((id) => world.wrestlers[id]!).filter(Boolean), [world]);
  const summary = summarizeSegment(segment, roster, world);
  const filled = spots.filter((s) => s.wrestlerId).length;
  const main = index === total - 1;
  const sides = format.shape.length;
  const royal = format.id === 'battleRoyal';

  return (
    <div
      data-testid={`segment-${index}`}
      onClick={onPick}
      className={`relative cursor-pointer rounded-2xl border-2 border-neutral-950 p-3 shadow-[4px_4px_0_#000] transition ${
        main ? 'bg-gradient-to-br from-amber-950/80 to-neutral-900' : 'bg-neutral-900/90'
      } ${picked ? 'ring-2 ring-amber-400' : 'hover:ring-1 hover:ring-neutral-600'}`}
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className={`text-lg font-black uppercase italic leading-none ${main ? 'text-amber-300' : 'text-neutral-200'}`} style={DISPLAY}>
          {slotLabel(index, total)}
        </span>
        <span className="text-[11px] text-neutral-500">
          {filled} of {spots.length}
        </span>
        {picked && <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black uppercase text-neutral-950">Picked — click names to add</span>}
        <div className="ml-auto flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          {locked ? (
            <span className="rounded bg-rose-950 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-rose-300">Faction Destroyer — locked</span>
          ) : (
            <>
              <Select
                testId={`format-${index}`}
                ariaLabel="Match type"
                value={format.id}
                onChange={(v) => setFormat(index, v as MatchFormatId)}
                className="w-40"
                options={MATCH_FORMATS.map((f) => ({ value: f.id, label: f.label }))}
              />
              <button
                type="button"
                data-testid={`setup-${index}`}
                disabled={filled === 0}
                onClick={onSetUp}
                title="Stipulation, titles, referee, managers"
                className="rounded-lg bg-neutral-800 px-2.5 py-1.5 text-xs font-semibold text-neutral-200 ring-1 ring-neutral-700 hover:bg-neutral-700 disabled:opacity-40"
              >
                Set up ›
              </button>
            </>
          )}
        </div>
      </div>

      {/* The spaces, side by side with a VS between, or a field of ten for a battle royal. */}
      {royal ? (
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {spots.map((s) => (
            <Space
              key={s.number}
              testId={`spot-${index}-${s.number}`}
              to={{ kind: 'match', slot: index, side: s.side }}
              occupant={s.wrestlerId ? (world.wrestlers[s.wrestlerId] ?? null) : null}
              label={`${s.number} of ${spots.length}`}
              disabled={locked}
              compact
            />
          ))}
        </div>
      ) : (
        <div className="flex items-stretch gap-2">
          {format.shape.map((_, side) => (
            <div key={side} className="flex min-w-0 flex-1 items-center gap-2">
              {side > 0 && (
                <span className="shrink-0 text-lg font-black italic text-rose-500" style={DISPLAY}>
                  VS
                </span>
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                {spots
                  .filter((s) => s.side === side)
                  .map((s) => (
                    <Space
                      key={s.number}
                      testId={`spot-${index}-${s.number}`}
                      to={{ kind: 'match', slot: index, side }}
                      occupant={s.wrestlerId ? (world.wrestlers[s.wrestlerId] ?? null) : null}
                      label={`${s.number} of ${spots.length}`}
                      disabled={locked}
                      compact={sides > 2}
                    />
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* What kind of match it is, and what is riding on it. */}
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
        <span className="rounded bg-neutral-800 px-1.5 py-0.5 font-semibold text-neutral-200">{format.label}</span>
        {summary.stipulation && (
          <span className={`rounded px-1.5 py-0.5 ${summary.requirementsMet ? 'bg-sky-950 text-sky-300' : 'bg-amber-950 text-amber-300'}`} title={summary.stipulation.blurb}>
            {summary.stipulation.name}
            {!summary.requirementsMet && ' ⚠'}
          </span>
        )}
        {summary.stakes && summary.stakes !== 'Non-title' && <span className="rounded bg-amber-950 px-1.5 py-0.5 text-amber-300">{summary.stakes}</span>}
        {summary.rivalry && <HeatBadge heat={summary.rivalry.heat} shootHeat={summary.rivalry.shootHeat} />}
        {summary.odds !== null && <Odds probability={summary.odds} />}
        {format.minimum && filled < format.minimum && <span className="text-amber-400">Needs at least {format.minimum}</span>}
        {summary.storyline && <span className="truncate text-sky-400">Advances: {summary.storyline.name}</span>}
      </div>
    </div>
  );
}

function DarkTile({ index, picked, onPick }: { index: number; picked: boolean; onPick: () => void }) {
  const world = useGameStore((s) => s.world)!;
  const slot = world.currentDarkMatches[index]!;
  const at = (side: number) => {
    const p = slot.participants.find((x) => x.side === side);
    return p ? (world.wrestlers[p.wrestlerId] ?? null) : null;
  };
  return (
    <div
      data-testid={`dark-match-slot-${index}`}
      onClick={onPick}
      className={`cursor-pointer rounded-xl border-2 border-neutral-950 bg-neutral-900/80 p-2.5 shadow-[3px_3px_0_#000] ${picked ? 'ring-2 ring-amber-400' : ''}`}
    >
      <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-neutral-400">Dark match {index + 1}</div>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Space testId={`dark-${index}-0`} to={{ kind: 'dark', slot: index, side: 0 }} occupant={at(0)} label="1 of 2" compact />
        </div>
        <span className="text-sm font-black italic text-rose-500" style={DISPLAY}>
          VS
        </span>
        <div className="min-w-0 flex-1">
          <Space testId={`dark-${index}-1`} to={{ kind: 'dark', slot: index, side: 1 }} occupant={at(1)} label="2 of 2" compact />
        </div>
      </div>
    </div>
  );
}

function TalkTile({ index, picked, onPick }: { index: number; picked: boolean; onPick: () => void }) {
  const world = useGameStore((s) => s.world)!;
  const setPromo = useGameStore((s) => s.setPromo);
  const setConfrontation = useGameStore((s) => s.setConfrontation);
  const slot = world.currentPromos[index]!;
  const person = (id: Id | null | undefined) => (id ? (world.wrestlers[id] ?? null) : null);
  const speaker = person(slot.promoSpeakerId);
  const confront = slot.kind === 'confrontation';
  const topic = slot.promoTopicId ? promoTopicById(slot.promoTopicId) : null;
  const definition = slot.confrontationId ? confrontationById(slot.confrontationId) : null;
  const holdsTitle = Boolean(speaker && world.titles.some((t) => t.promotionId === world.promotion.id && t.currentHolderIds.includes(speaker.id)));
  return (
    <div
      data-testid={`promo-slot-${index}`}
      onClick={onPick}
      className={`cursor-pointer rounded-xl border-2 border-neutral-950 bg-neutral-900/80 p-2.5 shadow-[3px_3px_0_#000] ${picked ? 'ring-2 ring-amber-400' : ''}`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wide text-violet-300">🎤 {confront ? 'Confrontation' : 'Promo'} {index + 1}</span>
        <button
          type="button"
          data-testid={`promo-mode-${index}`}
          onClick={(e) => {
            e.stopPropagation();
            setConfrontation(index, { confrontationId: confront ? null : (offeredConfrontations(world, index)[0]?.id ?? null) });
          }}
          className="rounded border border-neutral-700 px-1.5 py-0.5 text-[10px] text-neutral-400 hover:text-neutral-200"
        >
          {confront ? 'Make it a promo' : 'Make it a confrontation'}
        </button>
      </div>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Space testId={`talk-${index}-speaker`} to={{ kind: 'talk', slot: index, role: 'speaker' }} occupant={speaker} label="Who talks" compact />
        </div>
        {confront && (
          <>
            <span className="text-[11px] font-black italic text-rose-400">vs</span>
            <div className="min-w-0 flex-1">
              <Space testId={`talk-${index}-opposite`} to={{ kind: 'talk', slot: index, role: 'opposite' }} occupant={person(slot.confrontationOppositeId)} label="Against" compact />
            </div>
          </>
        )}
        {!confront && topic?.needsTarget && (
          <>
            <span className="text-[11px] text-neutral-500">at</span>
            <div className="min-w-0 flex-1">
              <Space testId={`talk-${index}-target`} to={{ kind: 'talk', slot: index, role: 'target' }} occupant={person(slot.promoTargetId)} label="Aimed at" compact />
            </div>
          </>
        )}
      </div>
      {confront && definition?.needsThird && (
        <div className="mt-1.5">
          <Space testId={`talk-${index}-third`} to={{ kind: 'talk', slot: index, role: 'third' }} occupant={person(slot.confrontationThirdId)} label={definition.needsThird === 'ally' ? 'And…' : 'Over…'} compact />
        </div>
      )}
      <div className="mt-1.5" onClick={(e) => e.stopPropagation()}>
        {confront ? (
          <Select
            testId={`confrontation-kind-${index}`}
            value={slot.confrontationId ?? ''}
            onChange={(v) => setConfrontation(index, { confrontationId: v || null })}
            className="w-full"
            options={offeredConfrontations(world, index).map((c) => ({ value: c.id, label: c.name }))}
          />
        ) : (
          <Select
            testId={`promo-topic-${index}`}
            value={slot.promoTopicId ?? ''}
            onChange={(v) => setPromo(index, { topicId: v || null })}
            placeholder="What about?"
            className="w-full"
            options={PROMO_TOPICS.filter((t) => !t.needsChampion || holdsTitle).map((t) => ({ value: t.id, label: t.name }))}
          />
        )}
        {!confront && topic && (
          <div className="mt-1 text-[10px] leading-snug">
            <span className="text-emerald-400">↑ {topic.effect}</span> <span className="text-rose-400">↓ {topic.cost}</span>
          </div>
        )}
        {confront && definition && <div className="mt-1 text-[10px] leading-snug text-neutral-400">{definition.blurb}</div>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------- the screen --

export function CardBuilder({ onSetUpMatch }: { onSetUpMatch: (slotIndex: number) => void }) {
  const world = useGameStore((s) => s.world)!;
  const moves = useCardMoves();
  const [picked, setPicked] = useState<Picked>({ kind: 'match', slot: world.currentCard.length - 1 });

  const roster = world.promotion.rosterIds
    .map((id) => world.wrestlers[id])
    .filter((w): w is Wrestler => Boolean(w) && !w!.deceased && w!.role === 'wrestler');
  const men = roster.filter((w) => w.gender === 'm');
  const women = roster.filter((w) => w.gender === 'f');

  // Who is wrestling where tonight — what strikes them through in the lists.
  const booked = new Map<Id, string>();
  world.currentCard.forEach((s, i) => s.participants.forEach((p) => booked.set(p.wrestlerId, slotLabel(i, world.currentCard.length))));
  world.currentDarkMatches.forEach((s, i) => s.participants.forEach((p) => booked.set(p.wrestlerId, `Dark match ${i + 1}`)));

  /** A name clicked in a list: into the next open space of whatever is picked. */
  function clickPerson(w: Wrestler) {
    if (!picked) return;
    if (picked.kind === 'match') {
      const segment = world.currentCard[picked.slot];
      if (!segment || segment.systemForced) return;
      if (segment.participants.some((p) => p.wrestlerId === w.id)) return;
      const open = spotsOf(segment).find((s) => !s.wrestlerId);
      if (open) moves.place(w.id, { kind: 'roster' }, { kind: 'match', slot: picked.slot, side: open.side }, null);
    } else if (picked.kind === 'dark') {
      const slot = world.currentDarkMatches[picked.slot];
      if (!slot || slot.participants.some((p) => p.wrestlerId === w.id)) return;
      const side = [0, 1].find((s) => !slot.participants.some((p) => p.side === s));
      if (side !== undefined) moves.place(w.id, { kind: 'roster' }, { kind: 'dark', slot: picked.slot, side }, null);
    } else {
      const slot = world.currentPromos[picked.slot];
      if (!slot) return;
      const topic = slot.promoTopicId ? promoTopicById(slot.promoTopicId) : null;
      const definition = slot.confrontationId ? confrontationById(slot.confrontationId) : null;
      const order: TalkRole[] =
        slot.kind === 'confrontation' ? ['speaker', 'opposite', ...(definition?.needsThird ? (['third'] as const) : [])] : ['speaker', ...(topic?.needsTarget ? (['target'] as const) : [])];
      const has: Record<TalkRole, Id | null | undefined> = {
        speaker: slot.promoSpeakerId,
        target: slot.promoTargetId,
        opposite: slot.confrontationOppositeId,
        third: slot.confrontationThirdId,
      };
      const role = order.find((r) => !has[r]);
      if (role) moves.put(w.id, { kind: 'talk', slot: picked.slot, role });
    }
  }

  const isPicked = (kind: 'match' | 'dark' | 'talk', slot: number) => picked?.kind === kind && picked.slot === slot;

  return (
    <div>
      <ChampionsStrip />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[230px_minmax(0,1fr)_230px]">
        <RosterRail title="Men" people={men} booked={booked} onClickPerson={clickPerson} testId="rail-men" />

        <div className="flex min-w-0 flex-col gap-3">
          {/* Main event first: it is the one the whole night is built toward. */}
          {[...world.currentCard.keys()].reverse().map((index) => (
            <MatchTile
              key={world.currentCard[index]!.slot}
              segment={world.currentCard[index]!}
              index={index}
              total={world.currentCard.length}
              picked={isPicked('match', index)}
              onPick={() => setPicked({ kind: 'match', slot: index })}
              onSetUp={() => onSetUpMatch(index)}
            />
          ))}

          {world.currentPromos.length > 0 && (
            <section className="mt-2">
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-violet-300/80">On the microphone</h3>
              <div className="grid grid-cols-1 gap-2 xl:grid-cols-2">
                {world.currentPromos.map((_, i) => (
                  <TalkTile key={i} index={i} picked={isPicked('talk', i)} onPick={() => setPicked({ kind: 'talk', slot: i })} />
                ))}
              </div>
            </section>
          )}

          {world.currentDarkMatches.length > 0 && (
            <section className="mt-2">
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-400">Dark matches — never aired</h3>
              <div className="grid grid-cols-1 gap-2 xl:grid-cols-2">
                {world.currentDarkMatches.map((_, i) => (
                  <DarkTile key={i} index={i} picked={isPicked('dark', i)} onPick={() => setPicked({ kind: 'dark', slot: i })} />
                ))}
              </div>
            </section>
          )}
        </div>

        <RosterRail title="Women" people={women} booked={booked} onClickPerson={clickPerson} testId="rail-women" />
      </div>
    </div>
  );
}
