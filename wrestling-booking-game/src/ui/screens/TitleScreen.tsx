// The front door.
//
// Booting straight into the three-step new-game wizard was the app's first
// impression for months — no name on screen, no sense of what you were
// opening. A title screen is the cheapest, highest-leverage thing a game can
// have: one static screen the player sees exactly once per sitting, and it
// is the entire first impression.
//
// So it is a building, not a box on a black page: the arena backdrop
// (ArenaBackdrop.tsx), the belt logo up top, a line-up of small wrestlers
// along the bottom, and six big arcade tiles. Three of the tiles (Editor & art, Hall of Fame,
// and their side links) need a promotion to look at, so they continue the
// saved game and land straight on that screen — and sit greyed out with no
// save. "Saves & files" is the save slot itself: download it, load one from a
// file, or erase it, all on this device.
//
// Inlined as a base64 data URI by Vite's raised assetsInlineLimit (see
// vite.config.ts) rather than fetched at runtime — what keeps `npm run play`
// a single openable file with nothing loaded over the network.

import { useEffect, useMemo, useRef, useState } from 'react';
import { useGameStore } from '../../state/store';
import { clearSave, exportSave, importSave, loadGame, saveFilename, savedGameSummary } from '../../state/persist';
import { getReducedMotionPreference } from '../reducedMotion';
import { ArenaBackdrop } from '../components/ArenaBackdrop';
import { assignLook } from '../paperdoll/assignLook';
import { ComposedPortrait } from '../paperdoll/ComposedPortrait';
import type { Screen } from '../components/Nav';
import titleLogoUrl from '../assets/title-logo.jpg';

/** The screens a title tile can continue straight into. */
export type TitleJump = Extract<Screen, 'editor' | 'contactSheet' | 'legacy' | 'territories'>;

const DISPLAY = { fontFamily: 'Impact, Haettenschweiler, "Arial Narrow Bold", "Franklin Gothic Heavy", "Arial Black", sans-serif' };

function Logo() {
  return (
    // The source frame is a flat charcoal rectangle — a soft mask fade tried
    // to hide that edge and just made it fuzzy instead of gone. Framing it on
    // purpose, like a plaque, reads as a choice rather than a fumbled attempt
    // at transparency: a hairline gold border echoing the belt's own trim,
    // rounded corners, and a shadow that lifts it off the page.
    <div className="mx-auto w-full max-w-lg overflow-hidden rounded-2xl border border-amber-600/50 shadow-[0_0_60px_-10px_rgba(245,158,11,0.55)]">
      <img src={titleLogoUrl} alt="Pro Wrestling: Rival Booker Battle" className="block w-full select-none" />
    </div>
  );
}

/**
 * A crowd of wrestlers along the bottom of the screen, in two staggered rows:
 * men and women in turn, made-up people drawn from the same paper-doll art as
 * the roster, small enough to be the back of the room rather than the subject
 * of it. Nobody in your game; the same faces every time (fixed ids), with a
 * little height and lean to each so they do not read as a row of stamps. The
 * back row is smaller and darker, and sits in the gaps of the front one.
 */
function LineupRow({ row, count, width, bottom, brightness }: { row: number; count: number; width: string; bottom: string; brightness: number }) {
  const people = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const n = row * 100 + i;
        const look = assignLook({ id: `title-lineup-${n}`, gender: (i + row) % 2 ? 'f' : 'm', masked: n % 7 === 3 });
        const wobble = ((n * 37) % 11) / 10; // 0..1, fixed per person
        return { i, look, lift: Math.round(wobble * 12), scale: 0.86 + wobble * 0.22, flip: n % 3 === 1 };
      }),
    [row, count],
  );
  return (
    <div className="pointer-events-none fixed inset-x-0 flex justify-center overflow-hidden" style={{ bottom }} aria-hidden>
      <div className="flex w-[120vw] shrink-0 items-end justify-around" style={{ paddingLeft: row ? '3vw' : 0 }}>
        {people.map((p) =>
          p.look ? (
            <div
              key={p.i}
              className="relative aspect-square shrink-0"
              style={{
                width,
                transform: `translateY(${-p.lift}px) scale(${p.flip ? -p.scale : p.scale}, ${p.scale})`,
                transformOrigin: '50% 100%',
                filter: `brightness(${brightness}) saturate(0.85) drop-shadow(0 -1px 0 rgba(245,158,11,0.45))`,
              }}
            >
              <ComposedPortrait look={p.look} alt="" />
            </div>
          ) : null,
        )}
      </div>
    </div>
  );
}

function Lineup() {
  return (
    <>
      <LineupRow row={1} count={22} width="clamp(48px, 5.4vw, 110px)" bottom="4.5vw" brightness={0.4} />
      <LineupRow row={0} count={18} width="clamp(64px, 7.2vw, 150px)" bottom="0px" brightness={0.66} />
      {/* Sink them into the room: dark at the floor, so the menu stays the subject. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-[22vh] bg-gradient-to-t from-black/85 via-black/30 to-transparent" aria-hidden />
    </>
  );
}

/** A big arcade tile: thick ink border, hard offset shadow, condensed italic heading. */
function Tile({
  testId,
  title,
  kicker,
  detail,
  tone,
  onClick,
  disabled,
  art,
  extra,
  delay,
}: {
  testId: string;
  title: string;
  kicker?: string;
  detail?: React.ReactNode;
  tone: 'gold' | 'yellow' | 'steel' | 'ember' | 'trophy' | 'slate';
  onClick?: () => void;
  disabled?: boolean;
  art?: React.ReactNode;
  /** A small second action inside the tile, under the main one. */
  extra?: React.ReactNode;
  delay: number;
}) {
  const tones = {
    gold: 'bg-gradient-to-br from-amber-400 to-orange-500 text-neutral-950',
    yellow: 'bg-gradient-to-br from-yellow-300 to-amber-400 text-neutral-950',
    steel: 'bg-gradient-to-br from-neutral-800 to-neutral-900 text-amber-100',
    ember: 'bg-gradient-to-br from-orange-600 to-rose-700 text-amber-50',
    trophy: 'bg-gradient-to-br from-amber-900 via-neutral-900 to-neutral-950 text-amber-200',
    slate: 'bg-gradient-to-br from-slate-800 to-slate-950 text-sky-100',
  } as const;
  const reduceMotion = getReducedMotionPreference();
  return (
    <div
      className={`group relative flex min-h-[150px] flex-col overflow-hidden rounded-xl border-[3px] border-neutral-950 shadow-[6px_6px_0_#000] transition ${tones[tone]} ${
        disabled ? 'opacity-45 grayscale-[0.6]' : 'hover:-translate-y-0.5 hover:shadow-[8px_9px_0_#000] active:translate-y-0.5 active:shadow-[3px_3px_0_#000]'
      } ${reduceMotion ? '' : 'ab-tile-in'}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {/* The drawing keeps to the right-hand strip, clear of the words. */}
      {art && <div className="pointer-events-none absolute inset-y-2 right-2 w-[34%]">{art}</div>}
      <button
        type="button"
        data-testid={testId}
        onClick={onClick}
        disabled={disabled}
        className={`relative flex flex-1 flex-col items-start justify-center gap-1 py-4 pl-5 text-left disabled:cursor-not-allowed ${art ? 'pr-[36%]' : 'pr-5'}`}
      >
        {kicker && <span className="text-[11px] font-bold uppercase tracking-[0.16em] opacity-75">{kicker}</span>}
        <span className="text-[34px] font-black uppercase italic leading-[0.95] tracking-tight drop-shadow-[2px_2px_0_rgba(0,0,0,0.35)]" style={DISPLAY}>
          {title}
        </span>
        {detail && <span className="mt-1 text-sm font-semibold opacity-85">{detail}</span>}
      </button>
      {extra && <div className="relative px-5 pb-3">{extra}</div>}
    </div>
  );
}

/** Line art for the tiles: drawn, not loaded, and faint enough to sit behind the words. */
const ART = {
  gears: (
    <svg viewBox="0 0 100 130" className="h-full w-full">
      <g fill="none" stroke="#f59e0b" strokeOpacity={0.5} strokeWidth={6}>
        <circle cx={58} cy={44} r={30} strokeDasharray="10 7" />
        <circle cx={58} cy={44} r={11} />
        <circle cx={30} cy={102} r={20} strokeDasharray="8 6" />
        <circle cx={30} cy={102} r={7} />
      </g>
    </svg>
  ),
  trophy: (
    <svg viewBox="0 0 100 130" className="h-full w-full">
      <g transform="translate(8 14)" fill="#f59e0b" fillOpacity={0.35} stroke="#fbbf24" strokeOpacity={0.8} strokeWidth={3} strokeLinejoin="round">
        <path d="M 10,0 L 74,0 Q 74,52 42,62 Q 10,52 10,0 Z" />
        <path d="M 10,10 Q -6,10 -4,28 Q -2,42 14,42 M 74,10 Q 90,10 88,28 Q 86,42 70,42" fill="none" />
        <rect x={36} y={62} width={12} height={20} />
        <path d="M 18,82 L 66,82 L 72,100 L 12,100 Z" />
      </g>
    </svg>
  ),
  figures: (
    <svg viewBox="0 0 100 130" className="h-full w-full">
      <g fill="none" stroke="#78350f" strokeOpacity={0.45} strokeWidth={3} strokeLinejoin="round">
        <path d="M 14,130 L 14,82 Q 14,58 34,54 L 41,52 Q 32,45 32,32 Q 32,14 48,14 Q 64,14 64,32 Q 64,45 55,52 L 62,54 Q 82,58 82,82 L 82,130" />
      </g>
    </svg>
  ),
  gear: (
    <svg viewBox="0 0 100 130" className="h-full w-full">
      {/* Ring gear on a rail: two singlets and a pair of boots. */}
      <g stroke="#000" strokeOpacity={0.5} strokeWidth={3} strokeLinejoin="round">
        <path d="M 4,8 L 20,8 L 25,20 L 35,20 L 40,8 L 56,8 L 52,62 L 8,62 Z" fill="#a855f7" fillOpacity={0.7} />
        <path d="M 44,26 L 60,26 L 65,38 L 75,38 L 80,26 L 96,26 L 92,82 L 48,82 Z" fill="#22d3ee" fillOpacity={0.65} />
        <path d="M 14,92 L 28,92 L 30,116 L 44,120 L 44,127 L 14,127 Z M 54,92 L 68,92 L 70,116 L 84,120 L 84,127 L 54,127 Z" fill="#1e293b" fillOpacity={0.85} />
      </g>
    </svg>
  ),
  disk: (
    <svg viewBox="0 0 100 130" className="h-full w-full">
      <g transform="translate(10 18)" fill="none" stroke="#7dd3fc" strokeOpacity={0.6} strokeWidth={4} strokeLinejoin="round">
        <path d="M 0,0 L 66,0 L 82,16 L 82,92 L 0,92 Z" />
        <rect x={16} y={0} width={42} height={28} />
        <rect x={12} y={50} width={58} height={34} />
      </g>
    </svg>
  ),
};

function download(text: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * The save slot, without opening the game. There is exactly one slot on this
 * device; a file is how a promotion leaves it or comes back. Loading a file
 * goes straight into that promotion, so when it would replace one already
 * here, it asks first — the one place on this screen something can be lost.
 */
function SavesPanel({ onClose }: { onClose: () => void }) {
  const importSaveFile = useGameStore((s) => s.importSaveFile);
  const continueGame = useGameStore((s) => s.continueGame);
  const [saved, setSaved] = useState(() => savedGameSummary());
  const [pending, setPending] = useState<{ raw: string; name: string; week: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmErase, setConfirmErase] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function picked(file: File) {
    setProblem(null);
    const raw = await file.text();
    const read = importSave(raw);
    if ('error' in read) {
      setProblem(read.error);
      return;
    }
    const next = { raw, name: read.file.promotionName, week: read.file.savedAtWeek };
    if (saved) setPending(next);
    else load(next.raw);
  }

  function load(raw: string) {
    const result = importSaveFile(raw);
    if (!result.ok) setProblem(result.error ?? 'That save would not load.');
  }

  function downloadCopy() {
    const file = loadGame();
    if (file) download(exportSave(file.world, file.rngState), saveFilename(file.world));
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Saves and files"
      data-testid="saves-panel"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl border-[3px] border-neutral-950 bg-gradient-to-b from-slate-800 to-slate-950 p-6 text-sky-50 shadow-[8px_8px_0_#000]"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-3xl font-black uppercase italic leading-none" style={DISPLAY}>
              Saves &amp; files
            </h2>
            <p className="mt-1 text-xs text-sky-200/70">
              One save slot on this device. A file is how a promotion leaves it, or comes back to it. Nothing is
              uploaded anywhere.
            </p>
          </div>
          <button type="button" data-testid="saves-close" onClick={onClose} className="rounded-lg px-2 py-1 text-sky-300 ring-1 ring-sky-800 hover:bg-sky-950">
            Close
          </button>
        </div>

        <section className="rounded-xl bg-black/30 p-4 ring-1 ring-sky-900">
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-400">On this device</div>
          {saved ? (
            <>
              <div className="mt-1 text-xl font-bold">{saved.promotionName}</div>
              <div className="text-sm text-sky-200/70">Saved at week {saved.week}</div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="saves-continue"
                  onClick={() => continueGame()}
                  className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-black text-neutral-950 hover:bg-amber-300"
                >
                  Continue
                </button>
                <button
                  type="button"
                  data-testid="saves-download"
                  onClick={downloadCopy}
                  className="rounded-lg bg-sky-800 px-4 py-2 text-sm font-bold text-white hover:bg-sky-700"
                >
                  Save a copy to a file
                </button>
                {!confirmErase ? (
                  <button
                    type="button"
                    data-testid="saves-delete"
                    onClick={() => setConfirmErase(true)}
                    className="ml-auto rounded-lg px-3 py-2 text-sm font-semibold text-rose-300 ring-1 ring-inset ring-rose-900 hover:bg-rose-950/60"
                  >
                    Erase
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="saves-delete-confirm"
                    onClick={() => {
                      clearSave();
                      setSaved(null);
                      setConfirmErase(false);
                    }}
                    className="ml-auto rounded-lg bg-rose-700 px-3 py-2 text-sm font-bold text-white hover:bg-rose-600"
                  >
                    Erase {saved.promotionName} for good
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="mt-1 text-sm text-sky-200/70">Nothing saved here yet.</div>
          )}
        </section>

        <section className="mt-4 rounded-xl bg-black/30 p-4 ring-1 ring-sky-900">
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-400">Load a save file</div>
          <p className="mt-1 text-xs text-sky-200/70">Pick a save you exported earlier. It opens straight into that promotion.</p>
          <input
            ref={input}
            type="file"
            accept="application/json,.json"
            data-testid="saves-load-input"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void picked(file);
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            type="button"
            data-testid="saves-load"
            onClick={() => input.current?.click()}
            className="mt-3 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-black text-neutral-950 hover:bg-emerald-400"
          >
            Choose a file…
          </button>
          {pending && saved && (
            <div className="mt-3 rounded-lg bg-amber-950/60 p-3 text-sm ring-1 ring-amber-800">
              <div>
                This replaces <b>{saved.promotionName}</b> (week {saved.week}) with <b>{pending.name}</b> (week {pending.week}).
              </div>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  data-testid="saves-load-confirm"
                  onClick={() => load(pending.raw)}
                  className="rounded-lg bg-amber-400 px-3 py-1.5 text-sm font-black text-neutral-950 hover:bg-amber-300"
                >
                  Replace and open
                </button>
                <button type="button" onClick={() => setPending(null)} className="rounded-lg px-3 py-1.5 text-sm text-amber-200 ring-1 ring-amber-800">
                  Keep mine
                </button>
              </div>
            </div>
          )}
          {problem && <div className="mt-3 text-sm text-rose-300" data-testid="saves-problem">{problem}</div>}
        </section>
      </div>
    </div>
  );
}

export function TitleScreen({
  onNewGame,
  onSettings,
  onContinueTo,
}: {
  onNewGame: () => void;
  onSettings: () => void;
  /** Continue the saved game and land on this screen rather than the card. Absent: those tiles just continue. */
  onContinueTo?: (screen: TitleJump) => void;
}) {
  const continueGame = useGameStore((s) => s.continueGame);
  const [savesOpen, setSavesOpen] = useState(false);
  const saved = savedGameSummary();
  const reduceMotion = getReducedMotionPreference();
  const jump = (screen: TitleJump) => (onContinueTo ? onContinueTo(screen) : continueGame());
  const needsSave = saved ? undefined : 'Needs a saved game';

  const sideLink = (testId: string, label: string, screen: TitleJump) => (
    <button
      type="button"
      data-testid={testId}
      disabled={!saved}
      onClick={() => jump(screen)}
      className="text-xs font-bold underline decoration-2 underline-offset-2 opacity-80 hover:opacity-100 disabled:cursor-not-allowed disabled:no-underline"
    >
      {label} →
    </button>
  );

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-neutral-950 text-neutral-100">
      <ArenaBackdrop />
      <Lineup />

      <div className="relative mx-auto flex min-h-screen max-w-5xl flex-col items-center px-6 pb-6 pt-8">
        <div className={`w-full ${reduceMotion ? '' : 'animate-rise-in'}`}>
          <Logo />
        </div>

        <div className="mt-5 text-center">
          <div
            className="bg-gradient-to-b from-amber-100 via-amber-300 to-amber-600 bg-clip-text text-3xl font-black uppercase italic tracking-wide text-transparent drop-shadow-[2px_3px_0_rgba(0,0,0,0.9)] md:text-4xl"
            style={DISPLAY}
          >
            Pro Wrestling Management Simulation
          </div>
          {saved && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border-2 border-neutral-950 bg-amber-400 px-4 py-1 text-xs font-semibold text-neutral-950 shadow-[3px_3px_0_#000]" data-testid="title-saved-pill">
              <span className="font-black uppercase tracking-wide">Saved game:</span>
              {saved.promotionName} · Week {saved.week}
            </div>
          )}
        </div>

        <div className="mt-7 grid w-full grid-cols-1 gap-4 md:grid-cols-3">
          <Tile
            testId="title-continue"
            tone="gold"
            kicker={saved ? 'Pick up where you left off' : 'Start your career first'}
            title="Continue game"
            detail={saved ? <>{saved.promotionName} · Week {saved.week} →</> : 'No saved game yet'}
            onClick={() => continueGame()}
            disabled={!saved}
            delay={0}
          />
          <Tile testId="title-settings" tone="steel" title="Settings" detail="Screen motion, and the save on this device" onClick={onSettings} art={ART.gears} delay={60} />
          <Tile
            testId="title-hall-of-fame"
            tone="trophy"
            title="Hall of Fame"
            detail={needsSave ?? 'The legends, the retired, the gone'}
            onClick={() => jump('legacy')}
            disabled={!saved}
            art={ART.trophy}
            extra={sideLink('title-territories', 'Territories', 'territories')}
            delay={120}
          />
          <Tile
            testId="title-new-game"
            tone="yellow"
            kicker="New booker"
            title="New promotion"
            detail="Pick a size, name it, open the doors"
            onClick={onNewGame}
            art={ART.figures}
            delay={180}
          />
          <Tile
            testId="title-editor"
            tone="ember"
            title="Editor & art"
            detail={needsSave ?? 'Rename, repackage, build somebody new'}
            onClick={() => jump('editor')}
            disabled={!saved}
            art={ART.gear}
            extra={sideLink('title-contact-sheet', 'Art contact sheet', 'contactSheet')}
            delay={240}
          />
          <Tile testId="title-saves" tone="slate" title="Saves & files" detail="Back up, load or erase a save" onClick={() => setSavesOpen(true)} art={ART.disk} delay={300} />
        </div>

        <div className="mt-auto pt-8 text-center">
          <span className="rounded-full border border-neutral-800 bg-black/60 px-4 py-1.5 text-[10px] uppercase tracking-[0.2em] text-neutral-400">
            Fully offline · your save never leaves this device
          </span>
        </div>
      </div>

      {savesOpen && <SavesPanel onClose={() => setSavesOpen(false)} />}
    </div>
  );
}
