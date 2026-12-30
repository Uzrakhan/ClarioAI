import type { AnalyzedReport } from "./report-store.ts";

export type TrendPoint = {
  reportId: string;
  date: string;
  value: number;
  rawValue: string;
  unit: string;
  flag: "low" | "normal" | "high" | "unknown";
  patientLabel: string;
};

export type BiomarkerSeries = {
  key: string;
  label: string;
  unit: string;
  refMin: number | null;
  refMax: number | null;
  points: TrendPoint[];
  latest: TrendPoint;
  previous: TrendPoint | null;
  delta: number | null;
  direction: "improved" | "worsened" | "stable" | "neutral";
};

type CanonicalRule = {
  key: string;
  label: string;
  defaultUnit: string;
  match: RegExp;
  exclude?: RegExp;
};

const CANONICAL_RULES: CanonicalRule[] = [
  { key: "hba1c", label: "HbA1c", defaultUnit: "%", match: /\bhba1c\b|glycosylated\s+h/i },
  { key: "haemoglobin", label: "Haemoglobin", defaultUnit: "g/dL", match: /\bhaemoglobin\b|\bhemoglobin\b|^hb$/i, exclude: /a1c|mch|mchc/i },
  { key: "fasting_glucose", label: "Fasting Glucose", defaultUnit: "mg/dL", match: /fasting.*(glucose|sugar)|\bfbs\b/i },
  { key: "tsh", label: "TSH (Thyroid)", defaultUnit: "µIU/mL", match: /\btsh\b|thyroid\s+stimulating/i },
  { key: "vitamin_d", label: "Vitamin D", defaultUnit: "ng/mL", match: /vitamin\s*d|25[\s-]*oh/i },
  { key: "vitamin_b12", label: "Vitamin B12", defaultUnit: "pg/mL", match: /vitamin\s*b[\s-]*12|cyanocobalamin/i },
  { key: "ldl", label: "LDL Cholesterol", defaultUnit: "mg/dL", match: /\bldl\b/i },
  { key: "hdl", label: "HDL Cholesterol", defaultUnit: "mg/dL", match: /\bhdl\b/i },
  { key: "triglycerides", label: "Triglycerides", defaultUnit: "mg/dL", match: /triglyceride|\btg\b/i },
  { key: "total_cholesterol", label: "Total Cholesterol", defaultUnit: "mg/dL", match: /total\s+cholesterol/i },
  { key: "creatinine", label: "Serum Creatinine", defaultUnit: "mg/dL", match: /creatinine/i, exclude: /urine|ratio/i },
  { key: "egfr", label: "eGFR", defaultUnit: "mL/min", match: /\begfr\b/i },
  { key: "sgot", label: "SGOT (AST)", defaultUnit: "U/L", match: /\bsgot\b|\bast\b/i },
  { key: "sgpt", label: "SGPT (ALT)", defaultUnit: "U/L", match: /\bsgpt\b|\balt\b/i },
  { key: "total_bilirubin", label: "Total Bilirubin", defaultUnit: "mg/dL", match: /total\s+bilirubin|bilirubin\s*\(?total\)?/i },
  { key: "ferritin", label: "Serum Ferritin", defaultUnit: "ng/mL", match: /ferritin/i },
  { key: "platelets", label: "Platelets", defaultUnit: "lakh/µL", match: /platelet/i },
  { key: "wbc", label: "WBC Count", defaultUnit: "/µL", match: /\bwbc\b|white\s+(blood\s+)?cell|total\s+leukocyte|\btlc\b/i },
];

export function canonicalizeBiomarker(testName: string): { key: string; label: string; defaultUnit: string } {
  const clean = testName.trim();
  for (const rule of CANONICAL_RULES) {
    if (rule.match.test(clean) && (!rule.exclude || !rule.exclude.test(clean))) {
      return { key: rule.key, label: rule.label, defaultUnit: rule.defaultUnit };
    }
  }
  const normalizedKey = clean.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  return { key: normalizedKey || "other", label: clean, defaultUnit: "" };
}

export function parseNumericValue(raw: string): number | null {
  const trimmed = raw.replace(/,/g, "").trim();
  if (!trimmed || /^[<>]/.test(trimmed)) return null;
  const match = trimmed.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const num = Number.parseFloat(match[0]);
  return Number.isFinite(num) ? num : null;
}

export function parseReferenceBounds(range: string): { min: number | null; max: number | null } {
  const clean = range.replace(/,/g, "").trim();
  if (!clean) return { min: null, max: null };

  const between = clean.match(/(-?\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(-?\d+(?:\.\d+)?)/i);
  if (between) {
    const min = Number.parseFloat(between[1]);
    const max = Number.parseFloat(between[2]);
    if (Number.isFinite(min) && Number.isFinite(max) && min <= max) {
      return { min, max };
    }
  }

  const below = clean.match(/(?:below|under|<|<=)\s*(-?\d+(?:\.\d+)?)/i);
  if (below) {
    const max = Number.parseFloat(below[1]);
    if (Number.isFinite(max)) return { min: 0, max };
  }

  const above = clean.match(/(?:above|over|>|>=)\s*(-?\d+(?:\.\d+)?)/i);
  if (above) {
    const min = Number.parseFloat(above[1]);
    if (Number.isFinite(min)) return { min, max: null };
  }

  return { min: null, max: null };
}

function normalizeValueForKey(key: string, value: number, raw: string, unit: string): { value: number; unit: string } {
  if (key === "platelets") {
    const combined = `${raw} ${unit}`.toLowerCase();
    if (combined.includes("lakh") || combined.includes("lac")) return { value, unit: "lakh/µL" };
    if (value > 1000) return { value: Number((value / 100_000).toFixed(2)), unit: "lakh/µL" };
    if (value > 15) return { value: Number((value / 100).toFixed(2)), unit: "lakh/µL" };
    return { value, unit: "lakh/µL" };
  }
  return { value, unit };
}

function computeDirection(
  latest: TrendPoint,
  previous: TrendPoint | null,
  refMin: number | null,
  refMax: number | null,
): BiomarkerSeries["direction"] {
  if (!previous) return "neutral";
  const delta = latest.value - previous.value;
  if (Math.abs(delta) < 0.01) return "stable";

  if (latest.flag === "normal" && (previous.flag === "high" || previous.flag === "low")) {
    return "improved";
  }
  if ((latest.flag === "high" || latest.flag === "low") && previous.flag === "normal") {
    return "worsened";
  }

  // Distance to target range
  const dist = (v: number) => {
    if (refMin !== null && v < refMin) return refMin - v;
    if (refMax !== null && v > refMax) return v - refMax;
    return 0;
  };
  if (refMin !== null || refMax !== null) {
    const prevDist = dist(previous.value);
    const currDist = dist(latest.value);
    if (currDist < prevDist) return "improved";
    if (currDist > prevDist) return "worsened";
  }
  return "neutral";
}

/**
 * Extracts chronological biomarker series across saved reports.
 * Series with 2+ points appear first, followed by flagged single-point baselines.
 */
export function buildBiomarkerTrends(
  reports: AnalyzedReport[],
  patientFilter?: string,
): BiomarkerSeries[] {
  const filtered = patientFilter && patientFilter !== "All"
    ? reports.filter((r) => r.patientLabel.toLowerCase() === patientFilter.toLowerCase())
    : reports;

  // Sort oldest -> newest so points are chronological
  const sorted = [...filtered].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  const map = new Map<
    string,
    {
      key: string;
      label: string;
      unit: string;
      refMin: number | null;
      refMax: number | null;
      points: TrendPoint[];
    }
  >();

  for (const report of sorted) {
    for (const item of report.results) {
      const num = parseNumericValue(item.value);
      if (num === null) continue;

      const canon = canonicalizeBiomarker(item.testName);
      const norm = normalizeValueForKey(canon.key, num, item.value, item.unit);
      const bounds = parseReferenceBounds(item.referenceRange);

      let entry = map.get(canon.key);
      if (!entry) {
        entry = {
          key: canon.key,
          label: canon.label,
          unit: norm.unit || canon.defaultUnit,
          refMin: bounds.min,
          refMax: bounds.max,
          points: [],
        };
        map.set(canon.key, entry);
      } else {
        if (entry.refMin === null && bounds.min !== null) entry.refMin = bounds.min;
        if (entry.refMax === null && bounds.max !== null) entry.refMax = bounds.max;
      }

      // Avoid duplicate point from same report
      if (entry.points.some((p) => p.reportId === report.id)) continue;

      entry.points.push({
        reportId: report.id,
        date: report.createdAt,
        value: norm.value,
        rawValue: item.value,
        unit: norm.unit || entry.unit,
        flag: item.flag,
        patientLabel: report.patientLabel,
      });
    }
  }

  const series: BiomarkerSeries[] = [];
  for (const entry of map.values()) {
    if (entry.points.length === 0) continue;
    const latest = entry.points[entry.points.length - 1];
    const previous = entry.points.length >= 2 ? entry.points[entry.points.length - 2] : null;
    const delta = previous ? Number((latest.value - previous.value).toFixed(2)) : null;

    series.push({
      ...entry,
      latest,
      previous,
      delta,
      direction: computeDirection(latest, previous, entry.refMin, entry.refMax),
    });
  }

  // Sort: multi-point trends first, then flagged latest values first
  series.sort((a, b) => {
    const aMulti = a.points.length >= 2 ? 0 : 1;
    const bMulti = b.points.length >= 2 ? 0 : 1;
    if (aMulti !== bMulti) return aMulti - bMulti;
    const aFlag = a.latest.flag === "high" || a.latest.flag === "low" ? 0 : 1;
    const bFlag = b.latest.flag === "high" || b.latest.flag === "low" ? 0 : 1;
    if (aFlag !== bFlag) return aFlag - bFlag;
    return b.points.length - a.points.length;
  });

  return series;
}

/**
 * Finds the previous reading for each test in a report (used in Doctor Visit Brief PDF).
 */
export function previousReadingsForReport(
  target: AnalyzedReport,
  allReports: AnalyzedReport[],
): Record<string, { value: string; date: string; delta: number | null }> {
  const targetTime = new Date(target.createdAt).getTime();
  const earlier = allReports.filter(
    (r) =>
      r.id !== target.id &&
      new Date(r.createdAt).getTime() <= targetTime &&
      (r.patientId && target.patientId
        ? r.patientId === target.patientId
        : r.patientLabel.toLowerCase() === target.patientLabel.toLowerCase()),
  );
  if (earlier.length === 0) return {};

  const earlierTrends = buildBiomarkerTrends(earlier);
  const byKey = new Map(earlierTrends.map((s) => [s.key, s.latest]));
  const out: Record<string, { value: string; date: string; delta: number | null }> = {};

  for (const item of target.results) {
    const canon = canonicalizeBiomarker(item.testName);
    const prev = byKey.get(canon.key);
    if (!prev) continue;
    const currNum = parseNumericValue(item.value);
    const currNorm = currNum !== null ? normalizeValueForKey(canon.key, currNum, item.value, item.unit).value : null;
    out[item.testName] = {
      value: `${prev.rawValue}${prev.unit ? ` ${prev.unit}` : ""}`.trim(),
      date: prev.date,
      delta: currNorm !== null ? Number((currNorm - prev.value).toFixed(2)) : null,
    };
  }
  return out;
}
