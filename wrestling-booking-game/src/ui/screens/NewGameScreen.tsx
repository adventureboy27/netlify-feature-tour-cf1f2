// Where a save begins.
//
// Three steps, in order: how many promotions are in this world, what each
// one is called and whether it's generated or imported from a file, then
// which one you're booking. The same three steps apply whether every
// promotion is invented from scratch or the whole thing came out of a
// roster file — importing was never a second, different way to start a
// game, just this same flow with some of the "generate" switches flipped
// to "import".
//
// The name of your own promotion matters more than it looks: every belt in
// the company is named after it, so step 3 is also where you decide what
// your world title is called.

import { useState } from 'react';
import { useGameStore } from '../../state/store';
import { RIVAL_PROMOTIONS } from '../../state/world';
import { resolveNewGamePlan, type SlotDraft } from '../../state/newGamePlan';
import { savedGameSummary } from '../../state/persist';
import { identityOf, PROMOTION_ARCHETYPES } from '../../data/promotionIdentity';
import { startingBlueprints } from '../../data/titles';
import { beltPrefix } from '../../data/promotionIdentity';
import { TitleBuilder, blankTitleBlueprint } from '../components/TitleBuilder';
import { PromotionMark } from '../components/PromotionMark';
import { Select } from '../components/Select';
import { worldSettingsFromPreset, worldSettingsFromCustom } from '../../engine/world/settings';
import { WORLD_PRESET_INFO, CUSTOM_PRESET_BOUNDS, customSqueezeLine } from '../../data/worldPresets';
import { rngFromSeed } from '../../engine/rng';
import { parseRoster, type RosterEntry } from '../../engine/world/roster-io';
import type { PromotionArchetype, TitleBlueprint, WorldPresetName } from '../../engine/types';
import { ArenaBackdrop } from '../components/ArenaBackdrop';
import { ScenarioArt } from '../components/ScenarioArt';

/** Enough for a company with divisions; past this no belt means anything. */
const MAX_BELTS = 10;
const MIN_PROMOTIONS = 1;
const MAX_PROMOTIONS = 7;

/** The three steps, named for what each one actually decides. */
const STEPS = ['Size & style', 'Name them', 'Play as & belts'] as const;

/** Smallest to biggest, then the one you build yourself: the order a newcomer reads them in. */
const PRESET_ORDER: readonly WorldPresetName[] = ['backyard', 'standard', 'territoryDays', 'sinkOrSwim', 'bigMoney', 'custom'];

/** Each starting position's own colours, so the six read apart at a glance. */
const PRESET_TONE: Record<WorldPresetName, string> = {
  backyard: 'bg-gradient-to-b from-emerald-800 to-emerald-950 text-emerald-50',
  standard: 'bg-gradient-to-b from-slate-700 to-slate-900 text-slate-50',
  territoryDays: 'bg-gradient-to-b from-[#e8d6b0] to-[#c9ae7e] text-[#2b1d0e]',
  sinkOrSwim: 'bg-gradient-to-b from-blue-800 to-blue-950 text-blue-50',
  bigMoney: 'bg-gradient-to-b from-yellow-300 to-amber-500 text-neutral-950',
  custom: 'bg-gradient-to-b from-neutral-700 to-neutral-900 text-neutral-50',
};

const DISPLAY = { fontFamily: 'Impact, Haettenschweiler, "Arial Narrow Bold", "Franklin Gothic Heavy", "Arial Black", sans-serif' };

function freshSlots(count: number, previous: SlotDraft[]): SlotDraft[] {
  const next = Array.from({ length: count }, (_, i) => previous[i] ?? { name: '', mode: 'generate' as const });
  return next;
}

/** Grow or shrink the belt list to match a chosen count, keeping what's already there. */
function resizeBelts(count: number, previous: TitleBlueprint[]): TitleBlueprint[] {
  if (count <= previous.length) return previous.slice(0, count);
  const next = [...previous];
  while (next.length < count) next.push(blankTitleBlueprint());
  return next;
}

export function NewGameScreen() {
  const newGame = useGameStore((s) => s.newGame);
  const newGameFromPlan = useGameStore((s) => s.newGameFromPlan);
  const continueGame = useGameStore((s) => s.continueGame);

  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [preset, setPreset] = useState<WorldPresetName>('backyard');
  const [customCash, setCustomCash] = useState(CUSTOM_PRESET_BOUNDS.cash.default);
  const [customRosterSize, setCustomRosterSize] = useState(CUSTOM_PRESET_BOUNDS.rosterSize.default);
  const [customCompanyRating, setCustomCompanyRating] = useState(CUSTOM_PRESET_BOUNDS.companyRating.default);
  const [customTerritoryFollowing, setCustomTerritoryFollowing] = useState(CUSTOM_PRESET_BOUNDS.territoryFollowing.default);
  const defaults =
    preset === 'custom'
      ? worldSettingsFromCustom({
          startingCash: customCash,
          startingRosterSize: customRosterSize,
          startingCompanyRating: customCompanyRating,
          startingTerritoryFollowing: customTerritoryFollowing,
        })
      : worldSettingsFromPreset(preset);
  const [promotionCount, setPromotionCount] = useState(1);

  const [slots, setSlots] = useState<SlotDraft[]>([{ name: '', mode: 'generate' }]);
  const [playerIndex, setPlayerIndex] = useState(0);

  const [fileLabel, setFileLabel] = useState<string | null>(null);
  const [fileEntries, setFileEntries] = useState<RosterEntry[] | null>(null);
  const [fileProblems, setFileProblems] = useState<string[]>([]);
  const [pastedText, setPastedText] = useState('');

  const [archetype, setArchetype] = useState<PromotionArchetype>(defaults.promotionArchetype);
  const [belts, setBelts] = useState<TitleBlueprint[]>(() => startingBlueprints(defaults.promotionArchetype));
  const [touched, setTouched] = useState(false);

  const [confirmingOverwrite, setConfirmingOverwrite] = useState(false);
  const [startProblems, setStartProblems] = useState<string[]>([]);
  const saved = savedGameSummary();

  const anyImporting = slots.some((s) => s.mode === 'import');
  const playerSlot = slots[playerIndex];
  const identity = identityOf(archetype);
  const prefix = beltPrefix((playerSlot?.name || 'Your Promotion').trim() || 'Your Promotion');

  function chooseArchetype(next: PromotionArchetype) {
    setArchetype(next);
    if (!touched) setBelts(startingBlueprints(next));
  }

  function editBelts(next: TitleBlueprint[]) {
    setTouched(true);
    setBelts(next);
  }

  function choosePromotionCount(count: number) {
    setPromotionCount(count);
    setSlots((prev) => freshSlots(count, prev));
    if (playerIndex >= count) setPlayerIndex(0);
  }

  function updateSlot(index: number, patch: Partial<SlotDraft>) {
    setSlots((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function surpriseName(index: number) {
    const used = new Set(slots.map((s) => s.name));
    const available = RIVAL_PROMOTIONS.map((p) => p.name).filter((n) => !used.has(n));
    const pick = available[Math.floor(Math.random() * available.length)] ?? `Promotion ${index + 1}`;
    updateSlot(index, { name: pick });
  }

  function loadRosterText(raw: string, label: string) {
    const result = parseRoster(raw);
    setFileLabel(label);
    setFileEntries(result.entries);
    setFileProblems(result.problems);
  }

  function handleFilePicked(file: File) {
    const reader = new FileReader();
    reader.onload = () => loadRosterText(String(reader.result ?? ''), file.name);
    reader.readAsText(file);
  }

  function applyPastedText() {
    if (!pastedText.trim()) return;
    loadRosterText(pastedText, 'pasted roster');
  }

  function goToStep3() {
    setStartProblems([]);
    setStep(3);
  }

  function readyForStep3(): string | null {
    if (slots.some((s) => !s.name.trim())) return 'Every promotion needs a name before you continue.';
    const names = slots.map((s) => s.name.trim().toLowerCase());
    if (new Set(names).size !== names.length) return 'Two promotions can’t share the same name.';
    if (anyImporting && (!fileEntries || fileEntries.length === 0)) {
      return 'Load a roster file for the promotions marked Import, or switch them to Generate.';
    }
    return null;
  }

  function start() {
    const finalSlots = slots.map((s) => ({ ...s, name: s.name.trim() }));

    if (promotionCount === 1 && finalSlots[0]!.mode === 'generate') {
      // The plain path — unchanged from before this feature existed, byte
      // for byte, so every existing save and test built on it keeps working.
      newGame({
        ...defaults,
        promotionName: finalSlots[0]!.name || defaults.promotionName,
        promotionArchetype: archetype,
        startingTitles: belts
          .filter((b) => b.suffix.trim().length > 0)
          .map((b) => ({ ...b, suffix: b.suffix.trim(), blurb: b.blurb.trim() || 'A championship.' })),
      });
      return;
    }

    const rng = rngFromSeed(`${defaults.seed}-import-split`);
    const { plan, problems } = resolveNewGamePlan(finalSlots, playerIndex, fileEntries, rng);
    if (!plan) {
      setStartProblems(problems);
      return;
    }

    // The player's own slot: fold in the archetype and belts chosen in step
    // 3 (only meaningful when it's a generated company — an imported one
    // keeps whatever house style its own file implies).
    const withPlayerChoices = {
      ...plan,
      slots: plan.slots.map((s, i) =>
        i === playerIndex && s.roster === 'generate' ? { ...s, archetype } : s,
      ),
    };

    newGameFromPlan(withPlayerChoices, {
      ...defaults,
      startingTitles: belts
        .filter((b) => b.suffix.trim().length > 0)
        .map((b) => ({ ...b, suffix: b.suffix.trim(), blurb: b.blurb.trim() || 'A championship.' })),
    });
  }

  const step2Error = readyForStep3();

  const presetCards = PRESET_ORDER.map((id) => {
    if (id === 'custom') {
      return { id, label: 'Custom', blurb: 'Build your own starting position instead of picking one off the shelf.', squeeze: null, cash: customCash, roster: customRosterSize };
    }
    const info = WORLD_PRESET_INFO.find((o) => o.id === id)!;
    const s = worldSettingsFromPreset(id);
    return { id, label: info.label, blurb: info.blurb, squeeze: info.theSqueeze, cash: s.startingCash, roster: s.startingPlayerRosterSize ?? s.startingRosterSize };
  });

  const panel = 'rounded-2xl border-2 border-neutral-950 bg-neutral-900/85 p-5 shadow-[5px_5px_0_#000] backdrop-blur-sm';
  const sectionLabel = 'mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300/80';
  const primaryButton =
    'rounded-xl border-2 border-neutral-950 bg-emerald-500 px-7 py-3 text-lg font-black uppercase italic text-neutral-950 shadow-[4px_4px_0_#000] transition hover:bg-emerald-400 active:translate-y-0.5 active:shadow-[2px_2px_0_#000] disabled:cursor-not-allowed disabled:opacity-40';
  const backButton = 'rounded-xl border-2 border-neutral-950 bg-neutral-800 px-5 py-3 text-sm font-bold text-neutral-200 shadow-[3px_3px_0_#000] hover:bg-neutral-700';

  return (
    // Rendered before a world exists, so — like TitleScreen and
    // SettingsScreen — this has no App-level wrapper above it to supply a
    // background. It brings its own: the same arena as the title screen,
    // dimmed, so the setup reads as the same building rather than a form.
    <div className="relative min-h-screen bg-neutral-950 text-neutral-100">
      <ArenaBackdrop dim />
      <div className="relative mx-auto max-w-6xl px-6 pb-10 pt-8">
        <h1
          className="bg-gradient-to-b from-amber-100 via-amber-300 to-amber-600 bg-clip-text text-center text-4xl font-black uppercase italic tracking-wide text-transparent drop-shadow-[2px_3px_0_rgba(0,0,0,0.9)] md:text-5xl"
          style={DISPLAY}
        >
          Take over a wrestling promotion
        </h1>
        <p className="mx-auto mt-2 max-w-3xl text-center text-sm text-neutral-300">
          You are the booker, plain and simple. You will never wrestle a single match — you decide exactly who is on
          the card, and this business decides absolutely everything else.
        </p>

        {saved && (
          <section className="mx-auto mt-5 flex max-w-4xl items-center justify-between gap-3 rounded-xl border-2 border-neutral-950 bg-emerald-950/80 px-4 py-2.5 shadow-[4px_4px_0_#000]">
            <div className="text-sm">
              <span className="font-bold">{saved.promotionName}</span>
              <span className="ml-2 text-xs text-emerald-200/70">Saved at week {saved.week}</span>
            </div>
            <button
              type="button"
              data-testid="continue-game"
              onClick={() => continueGame()}
              className="rounded-lg bg-emerald-500 px-4 py-1.5 text-sm font-black text-neutral-950 hover:bg-emerald-400"
            >
              Continue
            </button>
          </section>
        )}

        {/* For somebody who wants to see the game before deciding anything
            about it: the standard company, the default names, straight in.
            Everything below is still there for anybody who wants to choose. */}
        {step === 1 && (
          <section className="mx-auto mt-5 flex max-w-4xl flex-col items-start justify-between gap-4 rounded-2xl md:flex-row md:items-center border-[3px] border-neutral-950 bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-4 text-neutral-950 shadow-[6px_6px_0_#000]">
            <div className="min-w-0 flex-1">
              <div className="text-2xl font-black uppercase italic leading-none" style={DISPLAY}>
                Quick start
              </div>
              <div className="mt-1 text-sm font-semibold text-neutral-900/80">
                A standard company with a full roster and money in the bank. No setup — you are booking your first show in one click.
              </div>
            </div>
            <button
              type="button"
              data-testid="quick-start"
              onClick={() => newGame()}
              className="shrink-0 rounded-xl border-2 border-neutral-950 bg-yellow-300 px-6 py-2.5 text-xl font-black uppercase italic shadow-[4px_4px_0_#000] transition hover:bg-yellow-200 active:translate-y-0.5 active:shadow-[2px_2px_0_#000]"
              style={DISPLAY}
            >
              Start now →
            </button>
          </section>
        )}

        {/* Where you are in the three steps. */}
        <nav className="mx-auto mt-5 flex w-fit flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl border-2 border-neutral-950 bg-black/70 px-5 py-2 shadow-[3px_3px_0_#000]" aria-label="Setup steps">
          {STEPS.map((label, i) => {
            const n = (i + 1) as 1 | 2 | 3;
            return (
              <span key={label} className="flex items-center gap-3">
                {i > 0 && <span className="text-amber-500/70">›</span>}
                <span
                  aria-current={step === n ? 'step' : undefined}
                  className={`text-base font-black uppercase italic tracking-wide md:text-lg ${
                    step === n ? 'text-amber-300 underline decoration-amber-400 decoration-[3px] underline-offset-[6px]' : step > n ? 'text-neutral-300' : 'text-neutral-500'
                  }`}
                  style={DISPLAY}
                >
                  {n}. {label}
                </span>
              </span>
            );
          })}
        </nav>

        {step === 1 && (
          <>
            <section className="mt-6">
              <div className={sectionLabel}>Where you come in</div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {presetCards.map((card) => {
                  const chosen = preset === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      data-testid={`preset-${card.id}`}
                      onClick={() => setPreset(card.id)}
                      aria-pressed={chosen}
                      className={`group flex flex-col overflow-hidden rounded-2xl border-[3px] border-neutral-950 text-left shadow-[5px_5px_0_#000] transition ${PRESET_TONE[card.id]} ${
                        chosen
                          ? 'ring-4 ring-emerald-400 ring-offset-2 ring-offset-neutral-950 brightness-110'
                          : 'opacity-90 hover:-translate-y-0.5 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2 px-4 pb-2 pt-3">
                        <span className="text-2xl font-black uppercase italic leading-none" style={DISPLAY}>
                          {card.label}
                        </span>
                        <span className="shrink-0 rounded-full bg-black/45 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                          ${card.cash.toLocaleString()} · {card.roster} on payroll
                        </span>
                      </div>
                      <div className="mx-3 h-24 overflow-hidden rounded-lg border-2 border-neutral-950">
                        <ScenarioArt preset={card.id} />
                      </div>
                      <div className="flex flex-1 flex-col gap-1.5 px-4 pb-4 pt-3">
                        <span className="text-sm leading-snug opacity-95">{card.blurb}</span>
                        {chosen && card.squeeze && (
                          <span className="rounded-lg bg-black/35 px-2.5 py-1.5 text-[13px] font-semibold leading-snug text-amber-200">{card.squeeze}</span>
                        )}
                        {chosen && card.id === 'custom' && (
                          <span className="text-[13px] font-semibold text-amber-200">Set it up below ↓</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {preset === 'custom' && (
              <section className={`mt-5 ${panel}`} data-testid="custom-panel">
                <div className={sectionLabel}>Your own starting position</div>
                <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
                  <label className="block text-[11px] uppercase tracking-wider text-neutral-400">
                    Starting cash — ${customCash.toLocaleString()}
                    <input
                      type="range"
                      data-testid="custom-cash"
                      min={CUSTOM_PRESET_BOUNDS.cash.min}
                      max={CUSTOM_PRESET_BOUNDS.cash.max}
                      step={CUSTOM_PRESET_BOUNDS.cash.step}
                      value={customCash}
                      onChange={(e) => setCustomCash(Number(e.target.value))}
                      className="mt-2 w-full accent-emerald-400"
                    />
                  </label>
                  <label className="block text-[11px] uppercase tracking-wider text-neutral-400">
                    Starting roster size — {customRosterSize}
                    <input
                      type="range"
                      data-testid="custom-roster-size"
                      min={CUSTOM_PRESET_BOUNDS.rosterSize.min}
                      max={CUSTOM_PRESET_BOUNDS.rosterSize.max}
                      step={CUSTOM_PRESET_BOUNDS.rosterSize.step}
                      value={customRosterSize}
                      onChange={(e) => setCustomRosterSize(Number(e.target.value))}
                      className="mt-2 w-full accent-emerald-400"
                    />
                  </label>
                  <label className="block text-[11px] uppercase tracking-wider text-neutral-400">
                    How credible you already are, nationally
                    <input
                      type="range"
                      data-testid="custom-company-rating"
                      min={CUSTOM_PRESET_BOUNDS.companyRating.min}
                      max={CUSTOM_PRESET_BOUNDS.companyRating.max}
                      step={CUSTOM_PRESET_BOUNDS.companyRating.step}
                      value={customCompanyRating}
                      onChange={(e) => setCustomCompanyRating(Number(e.target.value))}
                      className="mt-2 w-full accent-emerald-400"
                    />
                  </label>
                  <label className="block text-[11px] uppercase tracking-wider text-neutral-400">
                    How loved you already are at home
                    <input
                      type="range"
                      data-testid="custom-territory-following"
                      min={CUSTOM_PRESET_BOUNDS.territoryFollowing.min}
                      max={CUSTOM_PRESET_BOUNDS.territoryFollowing.max}
                      step={CUSTOM_PRESET_BOUNDS.territoryFollowing.step}
                      value={customTerritoryFollowing}
                      onChange={(e) => setCustomTerritoryFollowing(Number(e.target.value))}
                      className="mt-2 w-full accent-emerald-400"
                    />
                  </label>
                </div>
                <div className="mt-3 text-sm text-amber-300" data-testid="custom-squeeze">
                  {customSqueezeLine(customCash, customRosterSize, customCompanyRating, customTerritoryFollowing)}
                </div>
              </section>
            )}

            {/* The dock: how big this world is, and on to naming it. */}
            <section className="mt-6 flex flex-col items-stretch gap-5 md:flex-row md:items-center">
              <div className={`flex-1 ${panel}`}>
                <label className="mb-2 block text-center text-sm font-black uppercase tracking-[0.12em] text-neutral-200" htmlFor="promotion-count">
                  How many promotions are in this world?
                </label>
                <div className="flex items-center gap-4">
                  <span className="w-12 shrink-0 rounded-lg bg-black/50 py-1.5 text-center text-2xl font-black text-amber-300 ring-1 ring-neutral-700" style={DISPLAY}>
                    {promotionCount}
                  </span>
                  <input
                    id="promotion-count"
                    type="range"
                    data-testid="promotion-count"
                    min={MIN_PROMOTIONS}
                    max={MAX_PROMOTIONS}
                    step={1}
                    value={promotionCount}
                    onChange={(e) => choosePromotionCount(Number(e.target.value))}
                    className="h-2 flex-1 accent-emerald-400"
                    aria-valuetext={promotionCount === 1 ? '1, solo' : `${promotionCount}, ${promotionCount - 1} rivals`}
                  />
                </div>
                <p className="mt-2 text-center text-xs text-neutral-400">
                  <span className="font-bold text-amber-300">
                    {promotionCount === 1 ? '1 — just you out there' : `${promotionCount} — you and ${promotionCount - 1} rival${promotionCount === 2 ? '' : 's'}`}
                  </span>
                  {' · '}Every other promotion is a real, running rival company from week one.
                </p>
              </div>
              <button type="button" data-testid="step1-next" onClick={() => setStep(2)} className={`${primaryButton} md:self-center md:px-10`} style={DISPLAY}>
                Next step →
              </button>
            </section>
          </>
        )}

        {step === 2 && (
          <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
            <section className={panel}>
              <div className={sectionLabel}>Name every promotion</div>
              <p className="mb-3 text-xs text-neutral-400">
                Generate builds you a full roster right on the spot. Import fills that promotion straight from a
                roster file — either tag wrestlers with a <code>company</code> matching the name typed here, or
                leave a file untagged and it gets divided evenly across whichever promotions here are set to Import.
              </p>
              <div className="flex flex-col gap-2">
                {slots.map((slot, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-neutral-950 bg-neutral-950/70 p-2">
                    <span className="w-6 text-center font-black text-amber-300" style={DISPLAY}>
                      {i + 1}
                    </span>
                    <input
                      type="text"
                      data-testid={`slot-name-${i}`}
                      value={slot.name}
                      placeholder={`Promotion ${i + 1}`}
                      onChange={(e) => updateSlot(i, { name: e.target.value })}
                      className="min-w-[10rem] flex-1 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      data-testid={`slot-surprise-${i}`}
                      onClick={() => surpriseName(i)}
                      className="rounded-lg bg-neutral-800 px-2.5 py-2 text-xs font-semibold text-neutral-200 hover:bg-neutral-700"
                    >
                      Surprise me
                    </button>
                    <div className="flex overflow-hidden rounded-lg ring-1 ring-neutral-700">
                      <button
                        type="button"
                        data-testid={`slot-generate-${i}`}
                        onClick={() => updateSlot(i, { mode: 'generate' })}
                        className={`px-2.5 py-2 text-xs font-semibold ${slot.mode === 'generate' ? 'bg-emerald-500 text-neutral-950' : 'bg-neutral-900 text-neutral-400'}`}
                      >
                        Generate
                      </button>
                      <button
                        type="button"
                        data-testid={`slot-import-${i}`}
                        onClick={() => updateSlot(i, { mode: 'import' })}
                        className={`px-2.5 py-2 text-xs font-semibold ${slot.mode === 'import' ? 'bg-sky-500 text-neutral-950' : 'bg-neutral-900 text-neutral-400'}`}
                      >
                        Import
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {anyImporting ? (
              <section className={panel}>
                <div className={sectionLabel}>Roster file</div>
                <input
                  type="file"
                  accept="application/json,.json"
                  data-testid="roster-file-input"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFilePicked(file);
                  }}
                  className="mb-3 block text-xs text-neutral-300"
                />
                <p className="mb-1 text-[11px] text-neutral-500">Or paste the file's contents:</p>
                <textarea
                  data-testid="roster-paste"
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  rows={6}
                  className="w-full rounded-lg border border-neutral-700 bg-neutral-950 px-2 py-1 font-mono text-[11px]"
                />
                <button
                  type="button"
                  data-testid="roster-paste-apply"
                  onClick={applyPastedText}
                  className="mt-2 rounded-lg bg-neutral-800 px-3 py-1.5 text-xs font-semibold text-neutral-200 hover:bg-neutral-700"
                >
                  Load pasted text
                </button>
                {fileEntries && (
                  <p className="mt-2 text-xs text-emerald-400" data-testid="roster-load-summary">
                    {fileLabel}: {fileEntries.length} wrestler{fileEntries.length === 1 ? '' : 's'} read.
                  </p>
                )}
                {fileProblems.length > 0 && (
                  <ul className="mt-1 list-disc pl-4 text-[11px] text-amber-400">
                    {fileProblems.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                )}
              </section>
            ) : (
              <section className={`${panel} text-sm text-neutral-400`}>
                <div className={sectionLabel}>Bringing your own wrestlers?</div>
                Switch any promotion to <b className="text-sky-300">Import</b> and a place to load a roster file appears
                here. Leave them all on Generate and every roster is made up for you.
              </section>
            )}

            <div className="flex flex-wrap items-center gap-3 lg:col-span-2">
              {step2Error && (
                <p className="mr-auto text-sm text-amber-400" data-testid="step2-error">
                  {step2Error}
                </p>
              )}
              <button type="button" onClick={() => setStep(1)} className={`${backButton} ${step2Error ? '' : 'mr-auto'}`}>
                ← Back
              </button>
              <button
                type="button"
                data-testid="step2-next"
                disabled={Boolean(step2Error)}
                onClick={goToStep3}
                className={primaryButton}
                style={DISPLAY}
              >
                Next step →
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
            <div className="flex flex-col gap-5">
              <section className={panel}>
                <div className={sectionLabel}>Which one do you book?</div>
                <div className="flex flex-wrap gap-2">
                  {slots.map((slot, i) => (
                    <button
                      key={i}
                      type="button"
                      data-testid={`play-as-${i}`}
                      onClick={() => setPlayerIndex(i)}
                      aria-pressed={playerIndex === i}
                      className={`rounded-xl border-2 border-neutral-950 px-3 py-2 text-sm font-bold shadow-[3px_3px_0_#000] ${
                        playerIndex === i ? 'bg-sky-500 text-neutral-950' : 'bg-neutral-800 text-neutral-200 hover:bg-neutral-700'
                      }`}
                    >
                      {slot.name || `Promotion ${i + 1}`}
                      {slot.mode === 'import' ? ' (import)' : ''}
                    </button>
                  ))}
                </div>
              </section>

              {playerSlot?.mode === 'generate' ? (
                <section className={panel}>
                  <div className={sectionLabel}>House style</div>
                  <div className="mb-3 flex items-center gap-3">
                    <PromotionMark name={playerSlot?.name || 'Your Promotion'} archetype={archetype} size="medium" />
                    <p className="text-xs text-neutral-400">
                      No logo to upload — this mark is generated from the name and the house style below, and updates
                      the moment either one changes.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PROMOTION_ARCHETYPES.map((option) => (
                      <button
                        key={option}
                        type="button"
                        data-testid={`house-style-${option}`}
                        onClick={() => chooseArchetype(option)}
                        aria-pressed={archetype === option}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          archetype === option ? 'bg-emerald-500 text-neutral-950' : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                        }`}
                      >
                        {identityOf(option).label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-3 text-sm text-neutral-300">{identity.knownFor}.</p>
                </section>
              ) : (
                <section className={`${panel} text-sm text-neutral-400`}>
                  Your roster is coming straight off the file — the house style and every belt follow exactly what
                  that company already was.
                </section>
              )}
            </div>

            {playerSlot?.mode === 'generate' && (
              <section className={panel}>
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <div className={sectionLabel}>Your championships</div>
                  {touched && (
                    <button
                      type="button"
                      data-testid="belts-reset"
                      onClick={() => {
                        setTouched(false);
                        setBelts(startingBlueprints(archetype));
                      }}
                      className="text-xs text-neutral-400 underline hover:text-neutral-200"
                    >
                      Back to the house lineup
                    </button>
                  )}
                </div>
                <p className="mb-3 text-xs text-neutral-400">
                  Name them whatever you want. These are what every single card you ever book is built toward.
                </p>
                <div className="mb-3 flex items-center gap-2 text-[11px] uppercase tracking-wider text-neutral-400">
                  How many championships?
                  <Select
                    testId="belt-count"
                    value={String(belts.length)}
                    onChange={(v) => {
                      setTouched(true);
                      setBelts((prev) => resizeBelts(Number(v), prev));
                    }}
                    className="w-16 normal-case tracking-normal"
                    options={Array.from({ length: MAX_BELTS + 1 }, (_, n) => n).map((n) => ({
                      value: String(n),
                      label: String(n),
                    }))}
                  />
                </div>
                <TitleBuilder belts={belts} prefix={prefix} onChange={editBelts} />
              </section>
            )}

            <div className="flex flex-wrap items-center gap-3 lg:col-span-2">
              {startProblems.length > 0 && (
                <ul className="w-full list-disc pl-4 text-sm text-amber-400" data-testid="start-problems">
                  {startProblems.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              )}
              <button type="button" onClick={() => setStep(2)} className={`${backButton} mr-auto`}>
                ← Back
              </button>
              {saved && !confirmingOverwrite ? (
                <button
                  type="button"
                  data-testid="start-new-game"
                  onClick={() => setConfirmingOverwrite(true)}
                  className={primaryButton}
                  style={DISPLAY}
                >
                  Start a new promotion
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="confirm-new-game"
                  onClick={start}
                  className={`${primaryButton} ${saved ? 'bg-amber-400 hover:bg-amber-300' : ''}`}
                  style={DISPLAY}
                >
                  {saved ? `Replace the ${saved.promotionName} save and start` : 'Open the doors →'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
