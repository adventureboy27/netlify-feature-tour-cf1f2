// The belt designer: build a championship belt part by part.
//
// Opened from the new-game championship builder and from every belt on the
// Promotion screen. Everything is a choice on Title.design (engine/types.ts),
// drawn by match/Belt.tsx — so what you build here is exactly what goes round
// the champion's waist in the ring. The plate and strap choices are shown as
// little belts rather than words, because "hubcap" means nothing until you
// see one.
//
// It works on a draft and hands back the finished belt on Save, so a belt
// redesigned mid-career makes one line of news, not one per click.

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { TITLE_COLORWAYS } from '../../data/titles';
import { prizeKind, TitleShowcase, type BeltLook } from '../match/Belt';
import type { BeltDesign, BeltEmblem, BeltPlateShape, BeltSidePlates, BeltStrap } from '../../engine/types';

const DISPLAY = { fontFamily: 'Impact, Haettenschweiler, "Arial Narrow Bold", "Franklin Gothic Heavy", "Arial Black", sans-serif' };

const PLATES: readonly { id: BeltPlateShape; label: string; wild?: boolean }[] = [
  { id: 'tier', label: 'House' },
  { id: 'shield', label: 'Crown shield' },
  { id: 'twin', label: 'Twin plates' },
  { id: 'oval', label: 'Oval' },
  { id: 'classic', label: 'Classic' },
  { id: 'octagon', label: 'Slab' },
  { id: 'screen', label: 'Screen' },
  { id: 'wings', label: 'Wings' },
  { id: 'hubcap', label: 'Hubcap', wild: true },
  { id: 'bigStar', label: 'Big star', wild: true },
  { id: 'skull', label: 'Skull', wild: true },
  { id: 'bolt', label: 'Lightning', wild: true },
  { id: 'flame', label: 'Flame', wild: true },
  { id: 'grille', label: 'Grille', wild: true },
  { id: 'licensePlate', label: 'Scrap plate', wild: true },
];
const STRAPS: readonly { id: BeltStrap; label: string; wild?: boolean }[] = [
  { id: 'leather', label: 'Leather' },
  { id: 'snakeskin', label: 'Snakeskin', wild: true },
  { id: 'chain', label: 'Chain', wild: true },
  { id: 'barbed', label: 'Barbed wire', wild: true },
  { id: 'tape', label: 'Duct tape', wild: true },
  { id: 'rope', label: 'Rope', wild: true },
  { id: 'denim', label: 'Denim', wild: true },
];
const EMBLEMS: readonly { id: BeltEmblem; label: string }[] = [
  { id: 'auto', label: 'House' },
  { id: 'star', label: 'Star' },
  { id: 'globe', label: 'Globe' },
  { id: 'crown', label: 'Crown' },
  { id: 'eagle', label: 'Eagle' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'skull', label: 'Skull' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'flame', label: 'Flame' },
  { id: 'none', label: 'None' },
];
const SIDES: readonly { id: BeltSidePlates; label: string }[] = [
  { id: 'auto', label: 'House' },
  { id: 'round', label: 'Round' },
  { id: 'square', label: 'Square' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'none', label: 'None' },
];
const JEWEL_COLOURS = ['#e02434', '#1f78e0', '#1ab364', '#8644e0', '#fffdf5', '#f59e0b', '#ec4899', '#0a0a0d'] as const;
const NEON_COLOURS = ['#22d3ee', '#f0abfc', '#a3e635', '#facc15', '#f43f5e', '#ffffff'] as const;

const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!;
const hex = () => `#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')}`;

/** A small belt in a button: one option, drawn. */
function OptionBelt({ look, label, chosen, onClick, testId }: { look: BeltLook; label: string; chosen: boolean; onClick: () => void; testId: string }) {
  return (
    <button
      type="button"
      data-testid={testId}
      aria-pressed={chosen}
      onClick={onClick}
      className={`flex flex-col items-center gap-1 rounded-lg p-1.5 transition ${
        chosen ? 'bg-amber-400/15 ring-2 ring-amber-400' : 'bg-black/40 ring-1 ring-neutral-800 hover:ring-neutral-500'
      }`}
    >
      <TitleShowcase look={look} className="w-full" />
      <span className={`text-[10px] font-semibold ${chosen ? 'text-amber-200' : 'text-neutral-400'}`}>{label}</span>
    </button>
  );
}

function Chips<T extends string>({ options, value, onPick, testPrefix }: { options: readonly { id: T; label: string }[]; value: T; onPick: (v: T) => void; testPrefix: string }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          data-testid={`${testPrefix}-${o.id}`}
          aria-pressed={value === o.id}
          onClick={() => onPick(o.id)}
          className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${value === o.id ? 'bg-amber-400 text-neutral-950' : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300/80">{title}</h3>
      {children}
    </section>
  );
}

export function BeltDesigner({
  look,
  heading,
  onSave,
  onClose,
  saveLabel = 'Done',
}: {
  /** The belt as it stands: its id (which seeds the house emblem), tier, division, name, colours and any design. */
  look: BeltLook;
  heading: string;
  onSave: (colorway: { strap: string; plate: string }, design: BeltDesign | null) => void;
  onClose: () => void;
  saveLabel?: string;
}) {
  const [colorway, setColorway] = useState(look.colorway);
  const [design, setDesign] = useState<BeltDesign>(look.design ?? {});
  const set = (patch: Partial<BeltDesign>) => setDesign((d) => ({ ...d, ...patch }));
  const draft: BeltLook = useMemo(() => ({ ...look, colorway, design }), [look, colorway, design]);
  const isBelt = prizeKind(look) === 'belt';
  const designed = Object.values(design).some((v) => v !== undefined && v !== null && v !== false && v !== 'auto' && v !== 'tier' && v !== 'leather');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function shuffle(wild: boolean) {
    const plates = wild ? PLATES.filter((p) => p.id !== 'tier') : PLATES.filter((p) => !p.wild);
    const straps = wild ? STRAPS : STRAPS.filter((s) => !s.wild || s.id === 'snakeskin');
    setDesign({
      plate: pick(plates).id,
      emblem: pick(EMBLEMS.filter((e) => e.id !== 'auto')).id,
      sides: pick(SIDES.filter((s) => s.id !== 'auto')).id,
      jewel: pick(JEWEL_COLOURS),
      strap: pick(straps).id,
      giant: wild ? Math.random() < 0.5 : false,
      spinner: wild ? Math.random() < 0.5 : false,
      neon: wild && Math.random() < 0.6 ? pick(NEON_COLOURS) : null,
    });
    const scheme = pick(TITLE_COLORWAYS);
    setColorway(wild ? { strap: Math.random() < 0.5 ? scheme.strap : hex(), plate: Math.random() < 0.5 ? scheme.plate : hex() } : { strap: scheme.strap, plate: scheme.plate });
  }

  const with_ = (patch: Partial<BeltDesign>): BeltLook => ({ ...draft, design: { ...design, ...patch } });

  // Portalled to the page itself: opened from inside a blurred panel (the
  // setup screen's), a fixed overlay would otherwise be pinned to that panel
  // — backdrop-filter makes it the containing block — and come out squashed.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={`Design the ${heading}`}>
      <div
        onClick={(e) => e.stopPropagation()}
        data-testid="belt-designer"
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border-[3px] border-neutral-950 bg-neutral-900 text-neutral-100 shadow-[8px_8px_0_#000]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-neutral-800 px-5 py-3">
          <h2 className="truncate text-2xl font-black uppercase italic" style={DISPLAY}>
            Belt designer
          </h2>
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-1 text-sm text-neutral-400 ring-1 ring-neutral-700 hover:text-neutral-100">
            Cancel
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:overflow-hidden">
          {/* ---- the belt, big ---- */}
          <div className="flex flex-col items-center justify-center gap-4 bg-[radial-gradient(ellipse_at_50%_45%,#4a3410,#0a0a0a_70%)] px-6 py-8">
            <TitleShowcase look={draft} className="w-full max-w-[420px] drop-shadow-[0_10px_16px_rgba(0,0,0,0.8)]" />
            <div className="text-center">
              <div className="text-xl font-black uppercase italic text-amber-100" style={DISPLAY}>
                {heading}
              </div>
              {!isBelt && (
                <p className="mt-1 max-w-xs text-xs text-neutral-400">
                  Named for a {prizeKind(look)}, so it is drawn as one. Its colours still apply; rename it without that word to build a belt.
                </p>
              )}
            </div>
            {isBelt && (
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" data-testid="belt-shuffle" onClick={() => shuffle(false)} className="rounded-lg bg-neutral-800 px-3 py-1.5 text-xs font-bold text-neutral-200 ring-1 ring-neutral-700 hover:bg-neutral-700">
                  🎲 Shuffle
                </button>
                <button type="button" data-testid="belt-go-wild" onClick={() => shuffle(true)} className="rounded-lg bg-fuchsia-600 px-3 py-1.5 text-xs font-black uppercase text-white ring-1 ring-fuchsia-400 hover:bg-fuchsia-500">
                  ⚡ Go wild
                </button>
                {designed && (
                  <button type="button" data-testid="belt-house-look" onClick={() => setDesign({})} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-neutral-400 ring-1 ring-neutral-700 hover:text-neutral-100">
                    House look
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ---- the parts ---- */}
          <div className="flex flex-col gap-5 p-5 lg:overflow-y-auto">
            {isBelt && (
              <>
                <Section title="Plate">
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                    {PLATES.map((p) => (
                      <OptionBelt
                        key={p.id}
                        testId={`belt-plate-${p.id}`}
                        label={p.label}
                        look={with_({ plate: p.id, spinner: false })}
                        chosen={(design.plate ?? 'tier') === p.id}
                        onClick={() => set({ plate: p.id })}
                      />
                    ))}
                  </div>
                </Section>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <Section title="Centre emblem">
                    <Chips options={EMBLEMS} value={design.emblem ?? 'auto'} onPick={(v) => set({ emblem: v })} testPrefix="belt-emblem" />
                  </Section>
                  <Section title="Side plates">
                    <Chips options={SIDES} value={design.sides ?? 'auto'} onPick={(v) => set({ sides: v })} testPrefix="belt-sides" />
                  </Section>
                </div>
                <Section title="Jewels">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="belt-jewel-auto"
                      onClick={() => set({ jewel: undefined })}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${design.jewel ? 'bg-neutral-800 text-neutral-300' : 'bg-amber-400 text-neutral-950'}`}
                    >
                      House
                    </button>
                    {JEWEL_COLOURS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Jewels ${c}`}
                        onClick={() => set({ jewel: c })}
                        className={`h-7 w-7 rounded-full border-2 ${design.jewel === c ? 'border-amber-300 ring-2 ring-amber-400' : 'border-neutral-950'}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </Section>
                <Section title="Strap">
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                    {STRAPS.map((s) => (
                      <OptionBelt
                        key={s.id}
                        testId={`belt-strap-${s.id}`}
                        label={s.label}
                        look={with_({ strap: s.id, spinner: false })}
                        chosen={(design.strap ?? 'leather') === s.id}
                        onClick={() => set({ strap: s.id })}
                      />
                    ))}
                  </div>
                </Section>
              </>
            )}

            <Section title="Strap and plate colours">
              <div className="grid grid-cols-2 gap-3">
                <label className="text-[10px] uppercase tracking-wider text-neutral-500">
                  Strap
                  <input
                    type="color"
                    data-testid="belt-color-strap"
                    value={colorway.strap}
                    onChange={(e) => setColorway({ ...colorway, strap: e.target.value })}
                    className="mt-1 h-9 w-full cursor-pointer rounded border border-neutral-700 bg-neutral-950"
                  />
                </label>
                <label className="text-[10px] uppercase tracking-wider text-neutral-500">
                  Plate
                  <input
                    type="color"
                    data-testid="belt-color-plate"
                    value={colorway.plate}
                    onChange={(e) => setColorway({ ...colorway, plate: e.target.value })}
                    className="mt-1 h-9 w-full cursor-pointer rounded border border-neutral-700 bg-neutral-950"
                  />
                </label>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {TITLE_COLORWAYS.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    data-testid={`belt-swatch-${c.name.replace(/\s+/g, '-')}`}
                    title={c.name}
                    onClick={() => setColorway({ strap: c.strap, plate: c.plate })}
                    className="flex h-7 w-7 overflow-hidden rounded border border-neutral-700"
                  >
                    <span className="h-full w-1/2" style={{ backgroundColor: c.strap }} />
                    <span className="h-full w-1/2" style={{ backgroundColor: c.plate }} />
                  </button>
                ))}
              </div>
            </Section>

            {isBelt && (
              <Section title="The wild stuff">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="belt-giant"
                    aria-pressed={Boolean(design.giant)}
                    onClick={() => set({ giant: !design.giant })}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold ${design.giant ? 'bg-amber-400 text-neutral-950' : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'}`}
                  >
                    Giant plate
                  </button>
                  <button
                    type="button"
                    data-testid="belt-spinner"
                    aria-pressed={Boolean(design.spinner)}
                    onClick={() => set({ spinner: !design.spinner })}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold ${design.spinner ? 'bg-amber-400 text-neutral-950' : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'}`}
                  >
                    Spinner
                  </button>
                  <span className="ml-2 text-[10px] uppercase tracking-wider text-neutral-500">Neon</span>
                  <button
                    type="button"
                    data-testid="belt-neon-off"
                    onClick={() => set({ neon: null })}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${design.neon ? 'bg-neutral-800 text-neutral-300' : 'bg-amber-400 text-neutral-950'}`}
                  >
                    Off
                  </button>
                  {NEON_COLOURS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Neon ${c}`}
                      data-testid={`belt-neon-${c.slice(1)}`}
                      onClick={() => set({ neon: c })}
                      className={`h-7 w-7 rounded-full border-2 ${design.neon === c ? 'border-white' : 'border-neutral-950'}`}
                      style={{ backgroundColor: c, boxShadow: `0 0 10px ${c}` }}
                    />
                  ))}
                </div>
              </Section>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-neutral-800 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-neutral-400 hover:text-neutral-100">
            Cancel
          </button>
          <button
            type="button"
            data-testid="belt-color-done"
            onClick={() => {
              onSave(colorway, designed ? design : null);
              onClose();
            }}
            className="rounded-xl border-2 border-neutral-950 bg-emerald-500 px-6 py-2 text-sm font-black uppercase text-neutral-950 shadow-[3px_3px_0_#000] hover:bg-emerald-400"
          >
            {saveLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
