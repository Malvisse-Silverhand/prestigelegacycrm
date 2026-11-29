// BMI for the CRM's Health block. Internal only: the prospect-facing form and
// the client portal never show it.
//
// The agency's rule of thumb: up to and including 29 is acceptable, above 29 is
// a risk flag. Underwriting may still decide otherwise -- this is a heads-up for
// the agent, not a decision.

export const BMI_NORMAL_MAX = 29;

/** Scale shown on the gauge. Values beyond it pin to the ends. */
export const BMI_GAUGE_MIN = 15;
export const BMI_GAUGE_MAX = 45;

export type BmiStatus = "normal" | "risky";

/** kg / m², one decimal. Null when either measurement is missing or not a positive number. */
export function computeBmi(heightCm: number | string | null | undefined, weightKg: number | string | null | undefined): number | null {
  const h = Number(heightCm);
  const w = Number(weightKg);
  if (!Number.isFinite(h) || !Number.isFinite(w) || h <= 0 || w <= 0) return null;
  const m = h / 100;
  return Math.round((w / (m * m)) * 10) / 10;
}

export function bmiStatus(bmi: number): BmiStatus {
  return bmi > BMI_NORMAL_MAX ? "risky" : "normal";
}

/** 0-100 position of a BMI along the gauge, clamped to the scale. */
export function gaugePercent(bmi: number): number {
  const clamped = Math.min(BMI_GAUGE_MAX, Math.max(BMI_GAUGE_MIN, bmi));
  return ((clamped - BMI_GAUGE_MIN) / (BMI_GAUGE_MAX - BMI_GAUGE_MIN)) * 100;
}
