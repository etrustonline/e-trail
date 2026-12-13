// Size suggestion from body measurements.
//
// This is a plain size-chart calculation, not AI: the try-on photo shows
// the look, and this module suggests which size to order. Charts follow
// common Bangladeshi ready-made garment sizing (Aarong / Sailor /
// Yellow-style chest-based charts, in inches, converted to cm here):
//
//   Girls (মেয়ে):  S 34" · M 36" · L 38" · XL 40" · XXL 42" chest,
//                  waist 28/30/32/34/36".
//   Boys (ছেলে):   S 38" · M 40" · L 42" · XL 44" · XXL 46" chest,
//                  waist 30/32/34/36/38" (panjabi/shirt charts).
//   Kids (বাচ্চা):  chest bands mapped to age sizes 2-3 / 4-5 / 6-7 /
//                  8-9 / 10-12 years.
//   Newborn:       by height/weight bands (0-3 / 3-6 / 6-9 / 9-12 months).
//
// Fit note: where the measurement falls inside the size band decides
// perfect / slightly tight (top of band) / slightly loose (bottom of
// band, or above the largest band). Shops vary — the UI says so.

import type { CategoryId, Lang, Measurements } from "./types";

export type SizeFit = "perfect" | "tight" | "loose";

export type SizeSuggestion = {
  size: string;
  fit: SizeFit;
};

const INCH_CM = 2.54;

type Band = { size: string; chestIn: number; waistIn: number };

const GIRLS_BANDS: Band[] = [
  { size: "S", chestIn: 34, waistIn: 28 },
  { size: "M", chestIn: 36, waistIn: 30 },
  { size: "L", chestIn: 38, waistIn: 32 },
  { size: "XL", chestIn: 40, waistIn: 34 },
  { size: "XXL", chestIn: 42, waistIn: 36 },
];

const BOYS_BANDS: Band[] = [
  { size: "S", chestIn: 38, waistIn: 30 },
  { size: "M", chestIn: 40, waistIn: 32 },
  { size: "L", chestIn: 42, waistIn: 34 },
  { size: "XL", chestIn: 44, waistIn: 36 },
  { size: "XXL", chestIn: 46, waistIn: 38 },
];

// Kids sizes are sold by age in Bangladesh; chest bands approximate the
// usual chart (chest in inches for the middle of each age band).
const KIDS_BANDS: Band[] = [
  { size: "2-3", chestIn: 21, waistIn: 19 },
  { size: "4-5", chestIn: 23, waistIn: 20 },
  { size: "6-7", chestIn: 25, waistIn: 21 },
  { size: "8-9", chestIn: 27, waistIn: 22.5 },
  { size: "10-12", chestIn: 30, waistIn: 24 },
];

// Pick the first band whose chart measurement covers the body
// measurement (with ~1" wearing ease for chest, 0.5" for waist), then
// judge fit by position: well inside = perfect, near the top = tight,
// below the first band or above the last = loose/tight respectively.
function suggestFromBands(
  bands: Band[],
  chestCm: number | null,
  waistCm: number | null,
): SizeSuggestion | null {
  const candidates: { index: number; fit: SizeFit }[] = [];

  const judge = (valueCm: number | null, pick: (b: Band) => number, easeIn: number) => {
    if (valueCm == null) return;
    const valueIn = valueCm / INCH_CM;
    for (let i = 0; i < bands.length; i++) {
      const band = bands[i];
      if (!band) continue;
      const chartIn = pick(band);
      if (valueIn <= chartIn + easeIn) {
        // Position inside this band: chart sizes step by ~2".
        const slack = chartIn + easeIn - valueIn;
        const fit: SizeFit = slack < 0.6 ? "tight" : slack > 2.6 ? "loose" : "perfect";
        candidates.push({ index: i, fit });
        return;
      }
    }
    // Above the largest chart size: suggest the largest, warn tight.
    candidates.push({ index: bands.length - 1, fit: "tight" });
  };

  judge(chestCm, (b) => b.chestIn, 1);
  judge(waistCm, (b) => b.waistIn, 0.5);
  if (candidates.length === 0) return null;

  // The bigger of chest/waist decides the size; if they disagree, the
  // smaller measurement will sit loose in that size.
  const index = Math.max(...candidates.map((c) => c.index));
  const deciding = candidates.filter((c) => c.index === index);
  const disagree = candidates.some((c) => c.index < index);
  let fit: SizeFit = deciding.some((c) => c.fit === "tight")
    ? "tight"
    : deciding.every((c) => c.fit === "loose")
      ? "loose"
      : "perfect";
  if (disagree && fit === "perfect") fit = "loose";
  const band = bands[index];
  if (!band) return null;
  return { size: band.size, fit };
}

// Newborn sizes go by height/weight bands, not chest/waist.
function suggestNewborn(m: Measurements, lang: Lang): SizeSuggestion | null {
  const bands = [
    { size: lang === "bn" ? "০-৩ মাস" : "0-3 months", maxHeightCm: 62, maxWeightKg: 6.5 },
    { size: lang === "bn" ? "৩-৬ মাস" : "3-6 months", maxHeightCm: 68, maxWeightKg: 8 },
    { size: lang === "bn" ? "৬-৯ মাস" : "6-9 months", maxHeightCm: 74, maxWeightKg: 9.5 },
    { size: lang === "bn" ? "৯-১২ মাস" : "9-12 months", maxHeightCm: 80, maxWeightKg: 11 },
  ];
  let index = -1;
  let tight = false;
  for (let i = 0; i < bands.length; i++) {
    const band = bands[i];
    if (!band) continue;
    const heightOk = m.heightCm == null || m.heightCm <= band.maxHeightCm;
    const weightOk = m.weightKg == null || m.weightKg <= band.maxWeightKg;
    if (heightOk && weightOk) {
      index = i;
      tight =
        (m.heightCm != null && band.maxHeightCm - m.heightCm < 2) ||
        (m.weightKg != null && band.maxWeightKg - m.weightKg < 0.5);
      break;
    }
  }
  if (m.heightCm == null && m.weightKg == null) return null;
  if (index === -1) {
    const last = bands[bands.length - 1];
    return last ? { size: last.size, fit: "tight" } : null;
  }
  const band = bands[index];
  if (!band) return null;
  return { size: band.size, fit: tight ? "tight" : "perfect" };
}

export function suggestSize(
  category: CategoryId,
  m: Measurements,
  lang: Lang,
): SizeSuggestion | null {
  switch (category) {
    case "women":
      return suggestFromBands(GIRLS_BANDS, m.chestCm, m.waistCm);
    case "men":
      return suggestFromBands(BOYS_BANDS, m.chestCm, m.waistCm);
    case "kids": {
      const s = suggestFromBands(KIDS_BANDS, m.chestCm, m.waistCm);
      if (!s) return null;
      return { size: lang === "bn" ? `${s.size} বছর` : `${s.size} years`, fit: s.fit };
    }
    case "newborn":
      return suggestNewborn(m, lang);
    case "accessories":
      return null;
  }
}

export function hasMeasurements(m: Measurements | null | undefined): boolean {
  if (!m) return false;
  return m.heightCm != null || m.weightKg != null || m.chestCm != null || m.waistCm != null;
}
