// One wrestler's full read-out — portrait, stats, tag partners and a
// manager as real tappable links, and everything a booker could know about
// this person. Shared by every screen that shows one wrestler in full:
// `WrestlerDetailScreen` (a real pushed screen, for a name tapped from
// somewhere with no list of its own to embed this in — a booking slot's
// cast, say) and the right-hand pane of the three master-detail screens
// (Roster, Free Agents, The competition), which show this same content
// beside their own list instead of navigating to it.
//
// The four consequential actions — retire, change role, release, repackage —
// only make sense for somebody on your own roster, so they render only when
// `editable` is true. A rival's wrestler or a free agent gets every read-out
// here and none of the levers.

import { useState } from 'react';
import { crownBadge, crownsFor, CUP_NAME } from '../../engine/world/cup';
import { useGameStore } from '../../state/store';
import { activeRivalriesFor } from '../../engine/sim/rivalry';
import { allStorylinesFor } from '../../engine/world/storyline';
import { CAREER_STATUS_LABELS, CAREER_STATUS_BLURBS, yearsPro } from '../../engine/career/status';
import { egoLabel } from '../../engine/career/ego';
import { stanceOn, bodyLine } from '../../engine/career/theBody';
import { leaveStatusLine, shunLine, shunned } from '../../engine/career/onOurWatch';
import { circleOf, circleSummary } from '../../engine/career/circle';
import { traitsOf } from '../../engine/career/personality';
import { motivationSymbolsOf } from '../../engine/career/motivation';
import { likeabilityLabel, ringcraftLabel } from '../../engine/sim/ringcraft';
import { injuryWord } from '../../engine/sim/casualties';
import { ASSIGNMENTS, assignmentById, assignmentOf } from '../../engine/career/assignment';
import { freshnessLabel, isStale } from '../../engine/sim/freshness';
import { pronounsFor } from '../../engine/career/pronouns';
import { retirementPressure } from '../../engine/career/retirement';
import { groupOf } from '../../engine/world/tagTeams';
import { billedAs } from '../../engine/generate/nickname';
import { KickFromGroupControl } from './KickFromGroupControl';
import { contractUrgency } from '../../engine/economy/contracts';
import { canChangeRole, lockLabel, TRANSITION_ROLE_LABELS } from '../../engine/career/transition';
import { severanceOwed, severanceWeight } from '../../engine/economy/termination';
import { titlesHeldBy, shortTitleName, reignLength } from '../../data/titles';
import { relationshipsFor, otherParty, isAlly, isEnemy, RELATIONSHIP_LABELS } from '../../engine/career/relationships';
import { MoodLine } from './Mood';
import { MiniStats, ReachLine } from './MiniStats';
import { strongholds } from '../../engine/career/reach';
import { patienceLeft } from '../../engine/career/lineage';
import { blockedBecause, perkUpkeep } from '../../engine/economy/perks';
import { hypeLabel } from '../../engine/career/hype';
import { fitLabel } from '../../engine/career/fit';
import { bookLine, clientCutLine, representativeOf, wearLabel } from '../../engine/career/representation';
import { stableOf } from '../../engine/world/managerStable';
import { isSuspended, recordLabel } from '../../engine/career/discipline';
import { PERKS } from '../../data/perks';
import { PaperDoll, lookSubjectOf } from '../paperdoll/PaperDoll';
import { GimmickHeatMeter, HeatBadge, Money } from './display';
import { CareerLedger } from './CareerLedger';
import { MaskWall } from './MaskWall';
import { BestMatches } from './BestMatches';
import { WrestlerRow } from './WrestlerRow';
import { scout, alignmentLabel } from '../../engine/career/scouting';
import { GENDER_LABEL } from './WrestlerRow';
import { conditionGrade, momentumGrade, statGrade, type Grade } from './grades';
import { popularityIn } from '../../engine/career/reach';
import type { Id, Title, Wrestler, WorldSettings } from '../../engine/types';

/**
 * Short enough for a button. The long names live in the engine's
 * TRANSITION_ROLE_LABELS, which is what the status line under them uses.
 */
const ROLE_BUTTON_LABELS = { wrestler: 'Wrestles', referee: 'Referees', manager: 'Manages' } as const;

/** Face / heel / tweener, spelled out. The dot alone was too subtle here. */
function alignmentOf(w: Wrestler): { label: string; className: string } {
  if (w.alignment >= 15) return { label: 'FACE', className: 'bg-emerald-900/70 text-emerald-300' };
  if (w.alignment <= -15) return { label: 'HEEL', className: 'bg-purple-900/70 text-purple-300' };
  return { label: 'TWEENER', className: 'bg-neutral-700 text-neutral-300' };
}

export function WrestlerDetailBody({
  wrestler: w,
  editable,
  onNavigateWrestler,
  onRepackage,
  onOpenFeuds,
  layout = 'stack',
}: {
  wrestler: Wrestler;
  /** Whether the consequential actions (retire, role, release, repackage) render at all. */
  editable: boolean;
  onNavigateWrestler: (id: Id) => void;
  onRepackage?: (id: Id) => void;
  /** This wrestler's own feud history — current feuds first, then everything settled. Renders only when they have any. */
  onOpenFeuds?: (id: Id) => void;
  /**
   * 'stack' (the default) is the single column every screen has always used.
   * 'dossier' is the roster's wide layout: a hero strip with three summary
   * boxes, then two columns (Dossier, below). The same sections either way.
   */
  layout?: 'stack' | 'dossier';
}) {
  const world = useGameStore((s) => s.world)!;
  const retireWrestler = useGameStore((s) => s.retireWrestler);
  const changeRole = useGameStore((s) => s.changeRole);
  const releaseWrestler = useGameStore((s) => s.releaseWrestler);
  const [releaseResult, setReleaseResult] = useState<string | null>(null);

  const currentYear = world.settings.startingYear + Math.floor(world.week / 52);
  const rivalries = activeRivalriesFor(world.rivalries, [w.id]);
  const belts = titlesHeldBy(world.titles, w.id);
  const alignment = alignmentOf(w);
  const group = groupOf(world.stables, w.id);
  // A locked Faction Destroyer member's contract clock is paused (see
  // store.ts's expireContracts call site) for as long as the countdown or
  // the forced match is live — the deal itself never runs out mid-story.
  const factionDestroyerLocked =
    world.factionDestroyer !== null &&
    group !== undefined &&
    (world.factionDestroyer.stableAId === group.id || world.factionDestroyer.stableBId === group.id);
  const pressure = retirementPressure(w, { currentYear, settings: world.settings });
  // What ending this deal early would cost. Zero for most of the card; a
  // year of a draw's wages for the ones you built up.
  const owed = severanceOwed(w.contract);
  const bonds = relationshipsFor(world.relationships, w.id)
    .filter((r) => world.promotion.rosterIds.includes(otherParty(r, w.id)))
    .slice(0, 3);

  const partners = (group?.memberIds ?? [])
    .filter((id) => id !== w.id)
    .map((id) => world.wrestlers[id])
    .filter((p): p is Wrestler => Boolean(p));
  const rep = representativeOf(world.representations ?? [], w.id);
  const manager = rep ? world.wrestlers[rep.managerId] : undefined;

  const crowns = crownsFor(world.cupHistory, w.id);
  const read = scout(w, world.settings);
  const circleLine = circleSummary(circleOf(world.relationships, w.id, world.settings), (id) => world.wrestlers[id]?.name);
  const stance = stanceOn(w, world.settings);
  const fit = fitLabel(w, world.promotion, world.settings);
  const hype = hypeLabel(w, world.settings);
  const discipline = recordLabel(w.discipline, world.week, world.settings);
  const cutLine = clientCutLine(rep, rep ? world.wrestlers[rep.managerId]?.name : undefined);
  const motivations = motivationSymbolsOf(w);
  const traits = traitsOf(w);
  const home = world.territories.find((t) => t.id === w.homeTerritoryId);

  // ---- the sections, each drawn once; the layouts below only arrange them ----

  const crownLine = crownBadge(crowns.length) && (
    <div
      className="truncate text-[11px] font-black tracking-wide text-amber-300"
      title={crowns.map((r) => `${CUP_NAME} ${r.year}, for ${r.promotionName}`).join(' · ')}
    >
      🏆 {crownBadge(crowns.length)}
    </div>
  );

  const beltBadges = belts.length > 0 && (
    <div className="mt-0.5 flex flex-wrap gap-1">
      {belts.map((belt) => (
        <span
          key={belt.id}
          className="flex items-center gap-1 rounded px-1 py-px text-[10px] font-medium"
          style={{ backgroundColor: belt.colorway.strap, color: belt.colorway.plate }}
          title={`${belt.name} — champion ${reignLength(belt, world.week)} weeks`}
        >
          <BeltIcon color={belt.colorway.plate} />
          {shortTitleName(belt)}
        </span>
      ))}
    </div>
  );

  // Tag partner(s)/stablemates and manager — real, tappable relationships,
  // not inert text.
  const partnersBlock = partners.length > 0 && (
    <div className="mb-3">
      <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
        <span>
          {group?.kind === 'stable' ? 'Faction' : partners.length > 1 ? 'Tag partners' : 'Tag partner'}
          {group && <span className="ml-1 text-sky-400">· {group.name}</span>}
        </span>
        {editable && group && (
          <KickFromGroupControl
            stableId={group.id}
            memberId={w.id}
            memberName={w.name}
            alreadyStaged={world.scheduledGroupTurns.some((t) => t.departingId === w.id)}
          />
        )}
      </div>
      {/* Small on purpose — the group's own header line above already says
          who they are and what belt they hold; this strip is only here so
          the association reads at a glance, not a second list to scan. */}
      <div className="flex flex-wrap gap-1.5">
        {partners.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onNavigateWrestler(p.id)}
            className="flex items-center gap-1.5 rounded-full border border-neutral-800 bg-neutral-900 py-1 pl-1 pr-2.5 hover:border-neutral-600"
          >
            <PaperDoll photoDataUrl={p.photoDataUrl} name={p.name} lookSubject={lookSubjectOf(p)} size="tiny" />
            <span className="max-w-[9rem] truncate text-[11px] text-neutral-300">{billedAs(p)}</span>
          </button>
        ))}
      </div>
    </div>
  );
  const managerBlock = manager && (
    <div className="mb-3">
      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Manager</div>
      <WrestlerRow wrestler={manager} settings={world.settings} compact onClick={() => onNavigateWrestler(manager.id)} />
    </div>
  );

  // The things a booker has to know before anything else: going, stale,
  // shunned, away, hurt, and what the doctor and the man say about it.
  const alertLines = (
    <>
      {/* They have told you they are going. Loudest thing on the card,
          because a fortnight of warning is the whole value of it. */}
      {w.noticeGivenWeek != null && (
        <div className="mt-0.5 text-[10px] font-semibold text-rose-300">
          Not re-signing. Working out the string on this deal, and then they are gone for good.
        </div>
      )}
      {/* How worn the act is. The penalty for a stale gimmick has always
          been live in the rating; the diagnosis was not anywhere the player
          could see. Words, never the number. */}
      {isStale(w, world.settings) && (
        <div className="mt-0.5 text-[10px] font-medium text-amber-400">
          {freshnessLabel(w, world.settings)} — this act is costing them every single match it is in.
        </div>
      )}
      {/* The room has decided this one was their fault. */}
      {shunned(w.blamedFor, world.week, world.settings) && (
        <div className="mt-0.5 text-[10px] font-semibold leading-snug text-rose-300">
          {shunLine(w.blamedFor!, world.week, world.settings, pronounsFor(w))}
        </div>
      )}
      {/* Away, and there is nothing wrong with them. */}
      {w.leave && (
        <div className="mt-0.5 text-[10px] leading-snug text-sky-300">
          {leaveStatusLine(w.leave)} <span className="text-neutral-500">{w.leave.reason}</span>
        </div>
      )}
      {/* injury — how bad it is, then how long that means. */}
      {w.injury && (
        <div className="mt-0.5 text-[10px] font-medium text-rose-400">
          ✚ {injuryWord(w.injury.grade, world.settings)} · out about {w.injury.weeksRemaining}{' '}
          {w.injury.weeksRemaining === 1 ? 'week' : 'weeks'}
        </div>
      )}
      {/* The two views on it — the doctor, and the man himself. */}
      {stance && (
        <>
          <div className="mt-0.5 text-[10px] leading-snug text-neutral-400">{stance.doctor.verdict}</div>
          <div className="text-[10px] leading-snug text-amber-400/90">{stance.man.says}</div>
        </>
      )}
    </>
  );
  const hasAlerts = w.noticeGivenWeek != null || isStale(w, world.settings) || shunned(w.blamedFor, world.week, world.settings) || Boolean(w.leave) || Boolean(w.injury) || Boolean(stance);

  // Who they travel with, and who they will not be in a room with.
  const circleBlock = circleLine && <div className="mt-0.5 text-[10px] leading-snug text-neutral-500">{circleLine}</div>;
  // And what has already happened to this body.
  const bodyBlock = bodyLine(w.injuryHistory ?? [], world.settings) && (
    <div className="mt-0.5 text-[10px] leading-snug text-neutral-600">{bodyLine(w.injuryHistory ?? [], world.settings)}</div>
  );

  const careerLine = (
    <div className="truncate text-[10px] text-amber-500/80" title={CAREER_STATUS_BLURBS[w.careerStatus]}>
      {CAREER_STATUS_LABELS[w.careerStatus]} · {yearsPro(w, currentYear)}y pro · {egoLabel(w.ego)}
      {group && <span className="ml-1 text-sky-400">· {group.name}</span>}
    </div>
  );
  const styleLine = (
    <div className="truncate text-[10px] text-neutral-500">
      {w.archetype} · {w.style} · {w.gimmick.name}
      {hype && <span className="ml-1 text-sky-400">· {hype}</span>}
    </div>
  );

  // The business side: a manager's cut, their own book, the office's file, the
  // fit with this company, and whose kid they are.
  const businessLines = (
    <>
      {/* What is leaving their purse every week, and to whom. */}
      {cutLine && (
        <div
          className="mt-0.5 truncate text-[10px] text-amber-400/80"
          title="The manager's cut. It comes straight out of what they earn, not out of your budget — but they will absolutely remember it come renewal."
        >
          {cutLine}
        </div>
      )}
      {/* Their own book, if they are the one taking a percentage. */}
      {w.role === 'manager' && wearLabel(w, world.settings) && (
        <div className="mt-0.5 truncate text-[10px] text-orange-400">
          {wearLabel(w, world.settings)} — flat-out too many people to be everywhere for
        </div>
      )}
      {w.role === 'manager' &&
        (() => {
          const stable = stableOf(world.managerStables ?? [], w.id);
          return stable ? <div className="mt-0.5 truncate text-[10px] font-medium text-sky-300">{stable.name}</div> : null;
        })()}
      {w.role === 'manager' && (
        <div className="mt-0.5 truncate text-[10px] text-sky-400/80">
          {bookLine(world.representations ?? [], w.id, (clientId) => world.wrestlers[clientId]?.contract?.weeklyRate ?? 0, world.settings)}
        </div>
      )}
      {/* A file at the office, and a suspension in particular. */}
      {discipline && <div className="mt-0.5 truncate text-[10px] text-rose-400">{discipline}</div>}
      {fit && (
        <div
          className={`mt-0.5 truncate text-[10px] ${fit === 'never quite fitted here' ? 'text-rose-400/80' : 'text-emerald-400/80'}`}
          title="How over this person can genuinely get in this company specifically."
        >
          {fit}
        </div>
      )}
      {/* Whose kid this is, and whether the name is still doing the work. */}
      {w.lineage && (
        <div
          className="mt-0.5 truncate text-[10px] text-violet-400"
          title={
            w.lineage.provenBy !== null
              ? `${w.name} is over on their own now — the name did its job`
              : `The crowd gives them their father's ovation for ${patienceLeft(w, world.week, world.settings)} more weeks`
          }
        >
          ⚭ {w.lineage.parentName}'s kid
          {w.lineage.provenBy !== null ? (
            <span className="ml-1 text-emerald-400">· made their own name</span>
          ) : (
            <span className="ml-1 text-amber-500/80">· {patienceLeft(w, world.week, world.settings)}w of goodwill left</span>
          )}
        </div>
      )}
    </>
  );

  // How far the name carries, and the towns that are actually theirs.
  const reachBlock = (
    <div className="mt-1 flex flex-wrap items-center gap-1.5">
      <ReachLine wrestler={w} settings={world.settings} />
      {strongholds(w, world.settings, 2).map((hold) => {
        const town = world.territories.find((t) => t.id === hold.territoryId);
        if (!town) return null;
        return (
          <span key={hold.territoryId} className="rounded bg-amber-950/60 px-1 py-px text-[9px] text-amber-300" title={`${w.name} is over in ${town.name}`}>
            {town.name}
          </span>
        );
      })}
      {home && (
        <span className="text-[9px] text-neutral-600" title="Where they are from">
          from {home.name}
        </span>
      )}
    </div>
  );

  // allies and enemies
  const bondChips = (big: boolean) =>
    bonds.length > 0 && (
      <div className="mt-1 flex flex-wrap gap-1">
        {bonds.map((bond) => {
          const other = world.wrestlers[otherParty(bond, w.id)];
          if (!other) return null;
          const tone = isEnemy(bond)
            ? big ? 'bg-rose-950/70 text-rose-300 ring-1 ring-inset ring-rose-800' : 'bg-rose-950/70 text-rose-300'
            : isAlly(bond)
              ? big ? 'bg-emerald-950/70 text-emerald-300 ring-1 ring-inset ring-emerald-800' : 'bg-emerald-950/70 text-emerald-300'
              : 'bg-neutral-800 text-neutral-400';
          return (
            <button
              key={`${bond.aId}-${bond.bId}`}
              type="button"
              onClick={() => onNavigateWrestler(other.id)}
              className={`transition hover:brightness-125 ${big ? 'rounded-full px-2.5 py-1 text-[11px] font-medium' : 'rounded px-1 py-px text-[9px]'} ${tone}`}
              title={`${RELATIONSHIP_LABELS[bond.type]} — ${other.name}`}
            >
              {isEnemy(bond) ? '✕' : '✓'} {other.name}
            </button>
          );
        })}
      </div>
    );

  const feudsBlock = (
    <>
      {rivalries.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {rivalries.map((r) => (
            <HeatBadge key={r.id} heat={r.heat} shootHeat={r.shootHeat} />
          ))}
        </div>
      )}
      {onOpenFeuds && allStorylinesFor(world.storylines, w.id).length > 0 && (
        <button
          type="button"
          data-testid={`open-feuds-${w.id}`}
          onClick={() => onOpenFeuds(w.id)}
          className="mt-1 self-start text-[10px] text-sky-400 underline-offset-2 hover:underline"
        >
          View feud history →
        </button>
      )}
    </>
  );

  const historyBlock = (
    <>
      {/* Where they have been, and what they did there. */}
      <CareerLedger wrestler={w} settings={world.settings} />
      {/* The nights they will be remembered for, with their stars. */}
      <BestMatches wrestler={w} settings={world.settings} />
      <MaskWall wrestler={w} wrestlers={world.wrestlers} settings={world.settings} />
    </>
  );

  const urgency = w.contract ? contractUrgency(w.contract) : null;
  const urgencyInk = urgency === 'Expiring' ? 'text-rose-400' : urgency === 'Running down' ? 'text-amber-400' : 'text-neutral-600';

  // The end of the road, and whether they are near it.
  const retireBlock = editable && pressure >= world.settings.retirementUiThreshold && (
    <div className="mt-1 flex items-center justify-between gap-2 text-[10px]">
      <span className="text-amber-500/90">{pressure >= 0.75 ? 'Talking about hanging them up' : 'Thinking about the end'}</span>
      <button
        type="button"
        data-testid={`retire-${w.id}`}
        onClick={() => retireWrestler(w.id)}
        className="rounded bg-neutral-800 px-1.5 py-0.5 text-neutral-300 hover:bg-amber-900/70"
      >
        Retire them
      </button>
    </div>
  );

  // What they do here, and whether they can be moved.
  const roleButtons = (big: boolean) => (
    <>
      <div className={`flex flex-wrap items-center ${big ? 'gap-2' : 'gap-1'}`}>
        {(['wrestler', 'referee', 'manager'] as const).map((role) => {
          const check = canChangeRole(w, role, world.week, world.settings);
          const current = w.role === role;
          return (
            <button
              key={role}
              type="button"
              data-testid={`role-${role}-${w.id}`}
              disabled={current || !check.ok}
              aria-pressed={current}
              title={current ? 'What they do now' : (check.reason ?? 'Move them into this job')}
              onClick={() => changeRole(w.id, role)}
              className={
                big
                  ? `flex-1 rounded-lg px-3 py-2 text-sm font-bold transition active:scale-95 ${
                      current
                        ? 'bg-emerald-600 text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.25)] ring-1 ring-emerald-400'
                        : check.ok
                          ? 'bg-neutral-800 text-neutral-200 ring-1 ring-inset ring-neutral-700 hover:bg-neutral-700'
                          : 'cursor-not-allowed bg-neutral-900 text-neutral-600 ring-1 ring-inset ring-neutral-800'
                    }`
                  : `rounded px-1.5 py-0.5 text-[10px] ${
                      current
                        ? 'bg-emerald-700 text-white'
                        : check.ok
                          ? 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                          : 'cursor-not-allowed bg-neutral-900 text-neutral-700'
                    }`
              }
            >
              {ROLE_BUTTON_LABELS[role]}
            </button>
          );
        })}
      </div>
      {w.role !== 'wrestler' && (
        <div className="mt-0.5 text-[10px] text-sky-400">
          {TRANSITION_ROLE_LABELS[w.role as 'referee' | 'manager']} · {lockLabel(w, world.week, world.settings)}
        </div>
      )}
    </>
  );

  // Cutting somebody, and what it costs.
  const severanceText = <span className={owed > 0 ? 'text-amber-400' : 'text-neutral-600'}>{severanceWeight(w.contract, world.promotion.bankBalance)}</span>;
  const releaseButton = (big: boolean) => (
    <button
      type="button"
      data-testid={`release-${w.id}`}
      onClick={() => setReleaseResult(releaseWrestler(w.id).reason)}
      className={
        big
          ? 'rounded-lg px-4 py-2 text-sm font-bold text-rose-300 ring-1 ring-inset ring-rose-900 transition hover:bg-rose-950/60 active:scale-95'
          : 'rounded bg-neutral-800 px-1.5 py-0.5 text-rose-300 hover:bg-rose-900/60'
      }
    >
      Release{owed > 0 && (
        <>
          {' '}
          · <Money amount={owed} />
        </>
      )}
    </button>
  );
  const releaseNote = releaseResult && <div className="text-[10px] text-rose-400">{releaseResult}</div>;
  // A character that is not working can be changed.
  const repackageButton = (big: boolean) =>
    onRepackage && (
      <button
        type="button"
        data-testid={`repackage-${w.id}`}
        onClick={() => onRepackage(w.id)}
        className={
          big
            ? 'rounded-lg bg-neutral-700 px-4 py-2 text-sm font-bold text-neutral-100 transition hover:bg-neutral-600 active:scale-95'
            : 'mt-1 w-full rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-300 hover:bg-neutral-700'
        }
      >
        Repackage
      </button>
    );
  const clausesLine = w.contract && w.contract.clauses.length > 0 && (
    <div className="mt-0.5 truncate text-[9px] text-amber-400/80" title={w.contract.clauses.join(', ')}>
      {w.contract.clauses.join(' · ')}
    </div>
  );

  if (layout === 'dossier') {
    return (
      <Dossier
        wrestler={w}
        editable={editable}
        belts={belts}
        crownLine={crownLine}
        alertLines={hasAlerts ? alertLines : null}
        partnersBlock={partnersBlock}
        managerBlock={managerBlock}
        circleBlock={circleBlock}
        bodyBlock={bodyBlock}
        businessLines={businessLines}
        reachBlock={reachBlock}
        bondChips={bondChips(true)}
        feudsBlock={feudsBlock}
        motivations={motivations}
        traits={traits}
        historyBlock={historyBlock}
        retireBlock={retireBlock}
        roleButtons={roleButtons(true)}
        severanceText={severanceText}
        releaseButton={releaseButton(true)}
        releaseNote={releaseNote}
        repackageButton={repackageButton(true)}
        clausesLine={clausesLine}
        factionDestroyerLocked={factionDestroyerLocked}
      />
    );
  }

  return (
    <div>
      {/* portrait + quick stats — the biggest bust crop the atlas has, since
          this is the one screen a wrestler is the entire point of. */}
      <div className="mb-3 flex gap-3">
        <div className="relative shrink-0">
          <PaperDoll photoDataUrl={w.photoDataUrl} name={w.name} lookSubject={lookSubjectOf(w)} size="large" />
          {w.injury && (
            <span
              className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-sm font-bold text-white shadow"
              title={`${w.injury.description} — ${w.injury.weeksRemaining} weeks out`}
            >
              ✚
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          {crownLine}
          {w.nickname && <div className="truncate text-[11px] italic text-amber-400/90">“{w.nickname}”</div>}
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className={`shrink-0 rounded px-1 py-px text-[9px] font-bold ${alignment.className}`}>{alignment.label}</span>
            <span className="shrink-0 text-[10px] text-neutral-500">age {w.age}</span>
          </div>
          {w.formerNames && w.formerNames.length > 0 && (
            <div className="truncate text-[9px] text-neutral-600">formerly {w.formerNames[w.formerNames.length - 1]!.name}</div>
          )}
          {beltBadges}
          <div className="mt-1">
            <MiniStats
              wrestler={w}
              settings={world.settings}
              titles={world.titles}
              territoryId={world.showSetup.territoryId}
              territoryName={world.territories.find((t) => t.id === world.showSetup.territoryId)?.name}
            />
          </div>
        </div>
      </div>

      {partnersBlock}
      {managerBlock}

      <div className="flex flex-col gap-0.5">
        {alertLines}
        {circleBlock}
        {bodyBlock}

        {/* who they are */}
        {careerLine}
        {styleLine}

        <div className="mt-1">
          <GimmickHeatMeter wrestler={w} settings={world.settings} />
        </div>

        {businessLines}

        {/* the read — why you would use them, and why you might not. */}
        <div className="mt-1 flex flex-col gap-px">
          <span className="text-[11px] leading-snug text-neutral-300">{read.pitch}</span>
          {read.catch ? (
            <span className="text-[11px] leading-snug text-rose-300/80">{read.catch}</span>
          ) : (
            <span className="text-[11px] leading-snug text-emerald-300/70">{read.cleanBill}</span>
          )}
        </div>

        {/* how they feel about you, and why. */}
        <MoodLine wrestler={w} settings={world.settings} size="sm" />

        {reachBlock}
        {bondChips(false)}
        {feudsBlock}

        {/* What they do with a week you did not book them for. */}
        <AssignmentRow wrestler={w} settings={world.settings} />

        {/* What they are like out there, and what the room makes of them. */}
        <div className="mt-0.5 flex flex-wrap gap-x-2 text-[10px] leading-snug">
          <span className="text-sky-400/90">{ringcraftLabel(w, world.settings)}</span>
          <span className="text-neutral-500">{likeabilityLabel(w, world.settings)}</span>
        </div>

        {/* What would actually satisfy this person. */}
        {motivations.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1 text-sm" title="What the icons mean, above the roster">
            {motivations.map((s) => (
              <span key={s.name} title={`${s.name} — ${s.blurb}`}>
                {s.icon}
              </span>
            ))}
          </div>
        )}

        {traits.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {traits.map((trait) => (
              <span key={trait.id} title={trait.blurb} className="rounded bg-violet-950/60 px-1.5 py-0.5 text-[10px] text-violet-300">
                {trait.name}
              </span>
            ))}
          </div>
        )}

        {historyBlock}

        {/* the deal */}
        <div className="mt-1 flex items-center justify-between border-t border-neutral-800 pt-1 text-[10px]">
          {w.contract ? (
            <>
              <span className="text-neutral-400">
                <Money amount={w.contract.weeklyRate} />
                <span className="text-neutral-600">/wk</span>
                <span className="ml-1 text-neutral-600">· {w.contract.weeksRemaining}w left</span>
              </span>
              {factionDestroyerLocked ? (
                <span className="text-amber-400" title="Nobody's clock runs out while the story is live">
                  Contract Frozen
                </span>
              ) : (
                <span className={urgencyInk}>{urgency}</span>
              )}
            </>
          ) : (
            <span className="text-rose-400">No contract</span>
          )}
        </div>

        {editable && (
          <>
            {retireBlock}
            <div className="mt-1 border-t border-neutral-800 pt-1">{roleButtons(false)}</div>
            <div className="mt-1 flex items-center justify-between gap-2 text-[10px]">
              {severanceText}
              {releaseButton(false)}
            </div>
            {releaseNote}
            {/* What is in the deal that is not money. */}
            <PerkRow wrestler={w} />
            {repackageButton(false)}
          </>
        )}

        {clausesLine}
      </div>
    </div>
  );
}

/**
 * The perks on somebody's contract, and the ones they have not earned.
 *
 * Blocked perks are shown greyed with the reason rather than hidden, because
 * "not before 30" is the sort of thing a booker plans around — and because a
 * list that silently grows as somebody ages reads as a bug.
 */
function PerkRow({ wrestler }: { wrestler: Wrestler }) {
  const world = useGameStore((s) => s.world)!;
  const setPerk = useGameStore((s) => s.setPerk);
  const [open, setOpen] = useState(false);
  if (!world.settings.perksEnabled || !wrestler.contract) return null;

  const year = world.settings.startingYear + Math.floor(world.week / 52);
  const ctx = { currentYear: year, isRenewal: true };
  const held = new Set(wrestler.contract.perks ?? []);
  const bill = perkUpkeep(wrestler);

  return (
    <div className="mt-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between rounded bg-neutral-950/60 px-2 py-1 text-[10px] text-neutral-400 hover:bg-neutral-900"
      >
        <span>
          {open ? '▾' : '▸'} What is in the deal
          {held.size > 0 && <span className="ml-1 text-violet-300">· {held.size}</span>}
        </span>
        {bill > 0 && (
          <span className="text-rose-300/80">
            <Money amount={bill} />
            /wk
          </span>
        )}
      </button>
      {open && (
        <div className="mt-1 flex flex-col gap-1">
          {PERKS.map((perk) => {
            const on = held.has(perk.id);
            const blocked = blockedBecause(perk, wrestler, ctx);
            return (
              <button
                key={perk.id}
                type="button"
                data-testid={`perk-${wrestler.id}-${perk.id}`}
                disabled={Boolean(blocked) && !on}
                onClick={() => setPerk(wrestler.id, perk.id, !on)}
                className={`rounded border p-1.5 text-left ${
                  on
                    ? 'border-violet-500 bg-violet-950/40'
                    : blocked
                      ? 'cursor-not-allowed border-neutral-900 bg-neutral-950/40 opacity-50'
                      : 'border-neutral-800 bg-neutral-900 hover:border-neutral-600'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-medium text-neutral-200">{perk.name}</span>
                  <span className="shrink-0 text-[10px] text-neutral-500">
                    {blocked && !on ? blocked : <Money amount={perk.weeklyCost} />}
                  </span>
                </div>
                <div className="text-[10px] text-neutral-500">{perk.blurb}</div>
                {perk.lockerRoomCost >= 0.2 && (
                  <div className="text-[10px] text-amber-400/80">The rest of that locker room is going to notice, guaranteed.</div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * What they are doing with the weeks they are not booked for.
 *
 * Read-only here on purpose. The control lives on the booking screen, next
 * to the card, because that is the same decision made at the same moment.
 */
function AssignmentRow({ wrestler, settings }: { wrestler: Wrestler; settings: WorldSettings }) {
  const doing = assignmentOf(wrestler, settings);
  const kind = assignmentById(doing)!;
  const pinned = Boolean(wrestler.assignment && wrestler.assignment !== 'auto');

  return (
    <div className="mt-0.5 flex items-baseline justify-between gap-2 text-[10px]">
      <span className="truncate text-neutral-500">
        Weeks off · <span className="text-sky-400/90">{kind.name}</span>
        {!pinned && <span className="text-neutral-600"> · office</span>}
      </span>
      {wrestler.doingThisWeek && <span className="shrink-0 text-neutral-600">{wrestler.doingThisWeek}</span>}
    </div>
  );
}

/** A tiny championship plate. Reads as a belt at 10px, which an emoji does not. */
function BeltIcon({ color }: { color: string }) {
  return (
    <svg width="10" height="8" viewBox="0 0 10 8" aria-hidden className="shrink-0">
      <rect x="0" y="3" width="10" height="2" fill={color} opacity="0.55" />
      <ellipse cx="5" cy="4" rx="2.6" ry="3.4" fill={color} />
    </svg>
  );
}

// ---- the roster's wide layout ----------------------------------------------

const DOSSIER_ALIGNMENT = {
  Face: 'bg-sky-600 text-white',
  Heel: 'bg-rose-600 text-white',
  Tweener: 'bg-amber-500 text-neutral-950',
} as const;

const AVAILABILITY_INK: Record<'bad' | 'warn' | 'good' | 'neutral', string> = {
  bad: 'text-rose-300',
  warn: 'text-amber-300',
  good: 'text-emerald-300',
  neutral: 'text-neutral-300',
};

/** The eight meters, in the two columns the dossier shows them in. */
const DOSSIER_METERS: readonly (readonly { key: string; title: string; of: (w: Wrestler) => number; grade: (v: number) => Grade }[])[] = [
  [
    { key: 'POP', title: 'Popularity', of: (w) => w.popularity, grade: statGrade },
    { key: 'STR', title: 'Strength', of: (w) => w.strength, grade: statGrade },
    { key: 'SKL', title: 'Skill', of: (w) => w.skill, grade: statGrade },
    { key: 'AGI', title: 'Agility', of: (w) => w.agility, grade: statGrade },
  ],
  [
    { key: 'STA', title: 'Stamina', of: (w) => w.stamina, grade: statGrade },
    { key: 'MIC', title: 'Mic work', of: (w) => w.charisma, grade: statGrade },
    { key: 'MOM', title: 'Momentum', of: (w) => w.momentum, grade: momentumGrade },
    { key: 'CON', title: 'Condition', of: (w) => w.health, grade: conditionGrade },
  ],
];

function Card({ title, children, testId }: { title?: string; children: React.ReactNode; testId?: string }) {
  return (
    <section data-testid={testId} className="rounded-xl border border-neutral-800 bg-neutral-950/50 p-4">
      {title && <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-500">{title}</h3>}
      {children}
    </section>
  );
}

/** A big summary box in the hero strip: the word, a bar, and what it means tonight. */
function Kpi({ label, grade, value, icon, children }: { label: string; grade: Grade; value: number; icon?: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 p-3">
      <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-500">{label}</span>
      <span className={`flex items-center gap-1.5 text-xl font-black leading-none ${grade.ink}`}>
        {icon && <span className="text-lg leading-none">{icon}</span>}
        {grade.word}
      </span>
      <span className="h-1.5 overflow-hidden rounded-full bg-neutral-800">
        <span className={`block h-full rounded-full ${grade.bar}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </span>
      {children && <span className="min-h-[14px] text-[11px] leading-snug">{children}</span>}
    </div>
  );
}

const capital = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

/**
 * The roster's dossier: everything WrestlerDetailBody shows, arranged for a
 * wide screen. A hero strip (who they are, and three summary boxes), then two
 * columns: the ring and the locker room on the left, morale, usage and the
 * deal on the right. History runs full width underneath.
 */
function Dossier(p: {
  wrestler: Wrestler;
  editable: boolean;
  belts: readonly Title[];
  crownLine: React.ReactNode;
  alertLines: React.ReactNode;
  partnersBlock: React.ReactNode;
  managerBlock: React.ReactNode;
  circleBlock: React.ReactNode;
  bodyBlock: React.ReactNode;
  businessLines: React.ReactNode;
  reachBlock: React.ReactNode;
  bondChips: React.ReactNode;
  feudsBlock: React.ReactNode;
  motivations: ReturnType<typeof motivationSymbolsOf>;
  traits: ReturnType<typeof traitsOf>;
  historyBlock: React.ReactNode;
  retireBlock: React.ReactNode;
  roleButtons: React.ReactNode;
  severanceText: React.ReactNode;
  releaseButton: React.ReactNode;
  releaseNote: React.ReactNode;
  repackageButton: React.ReactNode;
  clausesLine: React.ReactNode;
  factionDestroyerLocked: boolean;
}) {
  const world = useGameStore((s) => s.world)!;
  const setAssignment = useGameStore((s) => s.setAssignment);
  const w = p.wrestler;
  const settings = world.settings;
  const read = scout(w, settings);
  const alignment = alignmentLabel(w.alignment);
  const currentYear = settings.startingYear + Math.floor(world.week / 52);
  const here = popularityIn(w, world.showSetup.territoryId, settings);
  const townName = world.territories.find((t) => t.id === world.showSetup.territoryId)?.name ?? 'this town';
  const gap = here - w.popularity;
  const spent = w.energy <= settings.miniTiredEnergy;
  const worn = w.fatigueDebt >= settings.miniWornFatigue;
  const mom = momentumGrade(w.momentum);
  const doing = assignmentById(assignmentOf(w, settings))!;
  const pinned = Boolean(w.assignment && w.assignment !== 'auto');
  // Off the books for a reason of their own: the booking screen offers no
  // choice for these people, so neither does this.
  const sidelined = w.injury
    ? `Out ${w.injury.weeksRemaining} ${w.injury.weeksRemaining === 1 ? 'week' : 'weeks'}`
    : w.leave
      ? leaveStatusLine(w.leave)
      : w.vignette
        ? `Filming vignettes — ${w.vignette.weeksRemaining} more ${w.vignette.weeksRemaining === 1 ? 'week' : 'weeks'}`
        : isSuspended(w.discipline, world.week)
          ? 'Suspended'
          : null;
  const urgency = w.contract ? contractUrgency(w.contract) : null;
  const hype = hypeLabel(w, settings);

  return (
    <div data-testid={`dossier-${w.id}`} className="flex flex-col gap-5">
      {/* ---- hero strip ---- */}
      <section className="flex flex-col gap-4 rounded-xl border border-neutral-800 bg-gradient-to-br from-neutral-900 to-neutral-950 p-4 2xl:flex-row 2xl:items-stretch">
        <div className="flex min-w-0 flex-1 gap-4">
          <div className="relative shrink-0 self-start overflow-hidden rounded-lg ring-2 ring-neutral-700">
            <PaperDoll photoDataUrl={w.photoDataUrl} name={w.name} lookSubject={lookSubjectOf(w)} size="large" />
            {w.injury && (
              <span
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-sm font-bold text-white shadow"
                title={`${w.injury.description} — ${w.injury.weeksRemaining} weeks out`}
              >
                ✚
              </span>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            {p.crownLine}
            <h2 className="truncate text-2xl font-bold leading-tight text-neutral-50">{w.name}</h2>
            {w.nickname && <div className="-mt-1 truncate text-xs italic text-amber-400/90">“{w.nickname}”</div>}
            <div className="text-sm text-neutral-300" title={CAREER_STATUS_BLURBS[w.careerStatus]}>
              {CAREER_STATUS_LABELS[w.careerStatus]} · {capital(w.archetype)} · {capital(w.style)} · Age {w.age}
            </div>
            <div className="truncate text-[11px] text-neutral-500">
              {yearsPro(w, currentYear)}y pro · {egoLabel(w.ego)} · {w.gimmick.name}
              {hype && <span className="ml-1 text-sky-400">· {hype}</span>}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-black tracking-wide ${DOSSIER_ALIGNMENT[alignment]}`}>
                {alignment.toUpperCase()}
              </span>
              <span className="rounded-full border border-neutral-700 px-2 py-0.5 text-[11px] text-neutral-400" title="Division">
                {GENDER_LABEL[w.gender]}
              </span>
              {p.belts.map((belt) => (
                <span
                  key={belt.id}
                  className="flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-black text-neutral-950"
                  title={belt.name}
                >
                  ★ {shortTitleName(belt)}
                  <span className="font-semibold text-neutral-800">· {reignLength(belt, world.week) > 0 ? `${reignLength(belt, world.week)}w` : 'new'}</span>
                </span>
              ))}
            </div>
            {w.formerNames && w.formerNames.length > 0 && (
              <div className="truncate text-[10px] text-neutral-600">formerly {w.formerNames[w.formerNames.length - 1]!.name}</div>
            )}
          </div>
        </div>

        <div className="grid shrink-0 grid-cols-3 gap-2 2xl:w-[480px]">
          <Kpi label="Popularity" grade={statGrade(w.popularity)} value={w.popularity}>
            <ReachLine wrestler={w} settings={settings} />
            {Math.abs(gap) >= 2 && (
              <span className={`ml-1 ${gap > 0 ? 'text-emerald-400' : 'text-rose-400'}`} title={`In ${townName}, against their national profile`}>
                {gap > 0 ? '▲' : '▼'} here
              </span>
            )}
          </Kpi>
          <Kpi label="Condition" grade={conditionGrade(w.health)} value={w.health}>
            {w.injury ? (
              <span className="font-semibold text-rose-300">✚ Out {w.injury.weeksRemaining}w</span>
            ) : (
              <span className={`font-semibold ${AVAILABILITY_INK[read.availability.tone]}`}>{read.availability.label}</span>
            )}
            {!w.injury && (spent || worn) && <span className="ml-1 text-amber-300">☾ {worn ? 'Worn' : 'Tired'}</span>}
          </Kpi>
          <Kpi label="Momentum" grade={mom} value={w.momentum} icon={w.momentum >= 60 ? '🔥' : w.momentum < 40 ? '❄️' : undefined} />
        </div>
      </section>

      {/* The warnings, where they cannot be missed. */}
      {p.alertLines && (
        <section className="flex flex-col gap-0.5 rounded-xl border border-rose-900/70 bg-rose-950/20 px-4 py-3 [&_div]:text-xs">
          {p.alertLines}
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* ---- left: the ring, the read, the locker room ---- */}
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Ring profile" testId="dossier-attributes">
            <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 xl:grid-cols-1 2xl:grid-cols-2">
              {DOSSIER_METERS.map((column, c) => (
                <div key={c} className="flex flex-col gap-2.5">
                  {column.map((m) => {
                    const value = m.of(w);
                    const grade = m.grade(value);
                    return (
                      <div key={m.key} className="grid grid-cols-[30px_1fr_74px] items-center gap-2" title={`${m.title}: ${grade.word}`}>
                        <span className="font-mono text-[11px] font-bold text-neutral-400">{m.key}</span>
                        <span className="h-2 overflow-hidden rounded-full bg-neutral-800">
                          <span className={`block h-full rounded-full ${grade.bar}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
                        </span>
                        <span className={`truncate text-right text-[11px] font-semibold ${grade.ink}`}>{grade.word}</span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="mt-4 border-t border-neutral-800 pt-3">
              <div className="mb-1 text-[10px] uppercase tracking-wide text-neutral-500">Gimmick</div>
              <GimmickHeatMeter wrestler={w} settings={settings} />
              {p.bodyBlock}
            </div>
          </Card>

          {/* the read — why you would use them, and why you might not. */}
          <div data-testid="dossier-scout" className="rounded-r-xl border-l-4 border-emerald-500 bg-emerald-950/30 px-4 py-3">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-500/80">Scout report</div>
            <p className="text-base font-semibold leading-snug text-emerald-50">{read.pitch}</p>
            {read.catch ? (
              <p className="mt-1 text-sm leading-snug text-rose-300">{read.catch}</p>
            ) : (
              <p className="mt-1 text-sm leading-snug text-emerald-300/80">{read.cleanBill}</p>
            )}
          </div>

          <Card title="Tag team & locker room" testId="dossier-locker-room">
            {p.partnersBlock}
            {p.managerBlock}
            <div className="mb-1 text-[10px] uppercase tracking-wide text-neutral-500">Chemistry</div>
            {p.bondChips || <div className="text-[11px] text-neutral-600">No strong ties on this roster yet.</div>}
            {p.circleBlock}
            <div className="flex flex-col">{p.feudsBlock}</div>
            <div className="mt-2">{p.reachBlock}</div>
            <div className="flex flex-col">{p.businessLines}</div>

            <div className="mb-1 mt-4 text-[10px] uppercase tracking-wide text-neutral-500">Traits &amp; ambitions</div>
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-full bg-sky-950/60 px-2.5 py-1 text-[11px] text-sky-300 ring-1 ring-inset ring-sky-900">
                {ringcraftLabel(w, settings)}
              </span>
              <span className="rounded-full bg-neutral-900 px-2.5 py-1 text-[11px] text-neutral-400 ring-1 ring-inset ring-neutral-800">
                {likeabilityLabel(w, settings)}
              </span>
              {/* A motivation and a trait can share their words; say it once. */}
              {p.motivations.filter((s) => !p.traits.some((t) => t.name === s.name)).map((s) => (
                <span
                  key={s.name}
                  title={s.blurb}
                  className="flex items-center gap-1 rounded-full bg-amber-950/50 px-2.5 py-1 text-[11px] text-amber-200 ring-1 ring-inset ring-amber-900"
                >
                  <span aria-hidden>{s.icon}</span>
                  {s.name}
                </span>
              ))}
              {p.traits.map((trait) => (
                <span key={trait.id} title={trait.blurb} className="rounded-full bg-violet-950/60 px-2.5 py-1 text-[11px] text-violet-200 ring-1 ring-inset ring-violet-900">
                  {trait.name}
                </span>
              ))}
            </div>
          </Card>
        </div>

        {/* ---- right: morale, usage, the deal ---- */}
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Morale & usage" testId="dossier-morale">
            <MoodLine wrestler={w} settings={settings} size="lg" />

            {/* What they do with a week you did not book them for. The same
                choice, and the same store action, as the booking screen's
                "rest of the week": pick one to pin it, pick the pinned one
                again (or "Office decides") to hand it back. */}
            <div className="mt-4" data-testid={`roster-weeks-off-${w.id}`}>
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <span className="text-[10px] uppercase tracking-wide text-neutral-500">Weeks off</span>
                {w.doingThisWeek && <span className="truncate text-[10px] text-neutral-500">{w.doingThisWeek}</span>}
              </div>
              {sidelined ? (
                <div className="rounded-lg bg-neutral-900 px-3 py-2 text-sm text-neutral-400 ring-1 ring-inset ring-neutral-800">
                  {sidelined} — nothing to decide until they are back.
                </div>
              ) : p.editable && w.role === 'wrestler' ? (
                <>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-neutral-900 p-1 ring-1 ring-inset ring-neutral-800 sm:grid-cols-4">
                    {ASSIGNMENTS.map((option) => {
                      const on = doing.id === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          data-testid={`roster-week-${w.id}-${option.id}`}
                          aria-pressed={on}
                          title={option.blurb}
                          onClick={() => setAssignment(w.id, pinned && on ? 'auto' : option.id)}
                          className={`rounded-md px-2 py-1.5 text-xs font-semibold transition active:scale-95 ${
                            on
                              ? pinned
                                ? 'bg-sky-600 text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.25)]'
                                : 'bg-sky-950 text-sky-200 ring-1 ring-inset ring-sky-800'
                              : 'text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200'
                          }`}
                        >
                          {option.name}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1.5 flex items-start justify-between gap-3">
                    <span className="text-[11px] leading-snug text-neutral-500">{doing.blurb}</span>
                    {pinned ? (
                      <button
                        type="button"
                        data-testid={`roster-week-${w.id}-auto`}
                        onClick={() => setAssignment(w.id, 'auto')}
                        className="shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold text-neutral-400 ring-1 ring-inset ring-neutral-700 hover:text-neutral-200"
                        title="Let the office decide each week"
                      >
                        Office decides
                      </button>
                    ) : (
                      <span className="shrink-0 text-[11px] text-neutral-500" title="The office picks this each week until you choose">
                        Office&apos;s pick
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <span className="rounded-lg bg-sky-950/60 px-3 py-1.5 text-sm font-semibold text-sky-200 ring-1 ring-inset ring-sky-800">
                  {doing.name}
                </span>
              )}
            </div>

            {p.editable && (
              <div className="mt-4">
                <div className="mb-1.5 text-[10px] uppercase tracking-wide text-neutral-500">Active role</div>
                {p.roleButtons}
                {p.retireBlock}
              </div>
            )}
          </Card>

          <Card title="Contract & deal" testId="dossier-contract">
            {w.contract ? (
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="text-3xl font-black leading-none text-neutral-50">
                    <Money amount={w.contract.weeklyRate} />
                    <span className="text-base font-semibold text-neutral-500">/wk</span>
                  </div>
                  <div className="mt-1 text-sm text-neutral-400">{w.contract.weeksRemaining}w left</div>
                </div>
                {p.factionDestroyerLocked ? (
                  <span className="rounded-full bg-amber-950/60 px-3 py-1 text-sm font-bold text-amber-300 ring-1 ring-inset ring-amber-800" title="Nobody's clock runs out while the story is live">
                    Contract Frozen
                  </span>
                ) : (
                  <span
                    className={`rounded-full px-3 py-1 text-sm font-bold ring-1 ring-inset ${
                      urgency === 'Expiring'
                        ? 'bg-rose-950/60 text-rose-300 ring-rose-800'
                        : urgency === 'Running down'
                          ? 'bg-amber-950/60 text-amber-300 ring-amber-800'
                          : 'bg-emerald-950/50 text-emerald-300 ring-emerald-900'
                    }`}
                  >
                    {urgency}
                  </span>
                )}
              </div>
            ) : (
              <div className="text-lg font-bold text-rose-400">No contract</div>
            )}
            {p.editable && <div className="mt-2 text-xs">{p.severanceText}</div>}
            {p.clausesLine}
            {p.editable && (
              <>
                {/* What is in the deal that is not money. */}
                <div className="mt-3 [&_button]:text-[11px]">
                  <PerkRow wrestler={w} />
                </div>
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-neutral-800 pt-3">
                  <div>{p.repackageButton}</div>
                  {p.releaseButton}
                </div>
                {p.releaseNote}
              </>
            )}
          </Card>
        </div>
      </div>

      {/* Hidden while there is nothing in it: a new signing has no history yet,
          and an empty box reads as something failing to load. */}
      <div className="[&:not(:has(.dossier-history-body>*))]:hidden">
        <Card title="Career" testId="dossier-history">
          <div className="dossier-history-body flex flex-col gap-1">{p.historyBlock}</div>
        </Card>
      </div>
    </div>
  );
}
