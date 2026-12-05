/**
 * Numeric equivalence: compare two expressions at ~8 random points in a safe
 * domain, within a tolerance. Used instead of symbolic integration.
 *
 * TODO(B): parse LaTeX with @cortex-js/compute-engine, differentiate
 * symbolically, compile to JS and evaluate. Skip points where either side is
 * undefined (e.g. ln x for x <= 0) and require enough valid points.
 */
export const SAMPLE_POINTS = 8;
export const TOLERANCE = 1e-6;

export function numericallyEqual(_aLatex: string, _bLatex: string, _variable = "x"): boolean | "unsupported" {
  return "unsupported";
}

export function derivativeOf(_latex: string, _variable = "x"): string | "unsupported" {
  return "unsupported";
}
