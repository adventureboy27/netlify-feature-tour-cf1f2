// Words for a meter, for the places that want more than a bar.
//
// The roster dossier puts a word beside every stat bar and in its three big
// summary boxes, so a booker can compare people without judging bar lengths.
// §0 still holds: never the number. These are coarse bands, five words each,
// so the bar carries the detail and the word only names the neighbourhood.
//
// The cut-offs are display judgment, not balance: nothing in the simulation
// reads them.

export interface Grade {
  word: string;
  /** Text colour for the word. */
  ink: string;
  /** Fill colour for the bar beside it. */
  bar: string;
}

const BANDS = [85, 70, 55, 40] as const;
/** Momentum starts everybody at 50 and moves both ways, so its bands sit round the middle. */
const MOMENTUM_BANDS = [75, 60, 40, 25] as const;

function band(value: number, cuts: readonly number[] = BANDS): 0 | 1 | 2 | 3 | 4 {
  const i = cuts.findIndex((cut) => value >= cut);
  return (i === -1 ? 4 : i) as 0 | 1 | 2 | 3 | 4;
}

const STAT: readonly Grade[] = [
  { word: 'Elite', ink: 'text-sky-200', bar: 'bg-sky-400' },
  { word: 'Strong', ink: 'text-sky-300', bar: 'bg-sky-500' },
  { word: 'Solid', ink: 'text-neutral-300', bar: 'bg-sky-600' },
  { word: 'Fair', ink: 'text-neutral-400', bar: 'bg-sky-800' },
  { word: 'Weak', ink: 'text-neutral-500', bar: 'bg-neutral-600' },
];

const CONDITION: readonly Grade[] = [
  { word: 'Peak', ink: 'text-emerald-300', bar: 'bg-emerald-500' },
  { word: 'Good', ink: 'text-emerald-400', bar: 'bg-emerald-600' },
  { word: 'Worn', ink: 'text-amber-300', bar: 'bg-amber-500' },
  { word: 'Hurting', ink: 'text-orange-400', bar: 'bg-orange-600' },
  { word: 'Broken down', ink: 'text-rose-400', bar: 'bg-rose-600' },
];

const MOMENTUM: readonly Grade[] = [
  { word: 'Red hot', ink: 'text-orange-300', bar: 'bg-orange-500' },
  { word: 'Rising', ink: 'text-amber-300', bar: 'bg-amber-500' },
  { word: 'Steady', ink: 'text-neutral-300', bar: 'bg-neutral-400' },
  { word: 'Cooling', ink: 'text-sky-300', bar: 'bg-sky-600' },
  { word: 'Ice cold', ink: 'text-sky-400', bar: 'bg-sky-800' },
];

export const statGrade = (value: number): Grade => STAT[band(value)]!;
export const conditionGrade = (value: number): Grade => CONDITION[band(value)]!;
export const momentumGrade = (value: number): Grade => MOMENTUM[band(value, MOMENTUM_BANDS)]!;

/** Short forms for the list's stat pills, where a whole word will not fit. */
const SHORT: Record<string, string> = {
  Elite: 'ELITE',
  Strong: 'STRONG',
  Solid: 'SOLID',
  Fair: 'FAIR',
  Weak: 'WEAK',
  Peak: 'PEAK',
  Good: 'GOOD',
  Worn: 'WORN',
  Hurting: 'HURT',
  'Broken down': 'BROKEN',
  'Red hot': 'HOT',
  Rising: 'RISING',
  Steady: 'STEADY',
  Cooling: 'COOL',
  'Ice cold': 'COLD',
};
export const shortWord = (grade: Grade): string => SHORT[grade.word] ?? grade.word.toUpperCase();
