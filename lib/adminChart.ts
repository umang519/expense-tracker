// Axis maths for the admin signups chart. Pure so it can be unit-tested.

const MIN_AXIS_MAX = 4;
const SMALL_AXIS_LIMIT = 10;
// Multipliers of a power of ten. For values of 10 and up every product is an
// even whole number, so the mid tick (half the max) is always a whole number.
const NICE_STEPS = [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10];

export interface ChartAxis {
  /** Top of the axis; always >= the data maximum. */
  max: number;
  /** Tick values from the baseline to the top: [0, max / 2, max]. */
  ticks: [number, number, number];
}

/**
 * Smallest "round" even axis top that fits `dataMax`, so bars use most of the
 * plot height and gridlines land on whole counts.
 */
export function chartAxis(dataMax: number): ChartAxis {
  if (!Number.isFinite(dataMax) || dataMax < 0) {
    throw new RangeError(`chartAxis expects a non-negative finite number, got ${dataMax}`);
  }
  const max = dataMax <= SMALL_AXIS_LIMIT ? smallAxisMax(dataMax) : largeAxisMax(dataMax);
  return { max, ticks: [0, max / 2, max] };
}

function smallAxisMax(dataMax: number): number {
  const evenCeiling = Math.ceil(dataMax / 2) * 2;
  return Math.max(MIN_AXIS_MAX, evenCeiling);
}

function largeAxisMax(dataMax: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(dataMax));
  const step = NICE_STEPS.find((s) => Math.round(s * magnitude) >= dataMax);
  // NICE_STEPS ends at 10, so a step always exists; the guard keeps the type honest.
  if (step === undefined) throw new RangeError(`No axis step found for ${dataMax}`);
  return Math.round(step * magnitude);
}
