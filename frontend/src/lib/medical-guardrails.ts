import type { AnalyzedReport, AnalyzedResultItem } from "@/lib/report-store";

export type GuardrailFinding = {
  testName: string;
  value: string;
  reason: string;
};

function parseFirstNumber(raw: string): number | null {
  const cleaned = raw.replace(/,/g, "").trim();
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const num = Number.parseFloat(match[0]);
  return Number.isFinite(num) ? num : null;
}

/**
 * Normalizes platelet counts across Indian lab units:
 * - "0.38 lakh/uL" or "1.8 lakhs/cumm" -> 38,000 / 180,000
 * - "38,000 /uL" -> 38,000
 * - "38 x10^3/uL" -> 38,000
 */
export function normalizePlateletsPerUl(value: string, unit: string): number | null {
  const num = parseFirstNumber(value);
  if (num === null) return null;
  const combined = `${value} ${unit}`.toLowerCase();
  if (combined.includes("lakh") || combined.includes("lac")) {
    return num * 100_000;
  }
  if (combined.includes("10^3") || combined.includes("10³") || combined.includes("k/")) {
    return num * 1_000;
  }
  // If written as e.g. 0.4 without unit, treat < 15 as lakhs; if 15..999 treat as thousands
  if (num < 15) return num * 100_000;
  if (num < 1_000) return num * 1_000;
  return num;
}

/**
 * Deterministic Indian clinical safety check for critical lab values.
 * Acts as a fail-safe layer on top of the LLM so critical emergencies are never missed.
 */
export function detectCriticalLabValues(results: AnalyzedResultItem[]): GuardrailFinding[] {
  const findings: GuardrailFinding[] = [];
  let denguePositive = false;
  let plateletsPerUl: number | null = null;
  let plateletRaw = "";

  for (const r of results) {
    const name = r.testName.toLowerCase();
    const valStr = r.value.toLowerCase();
    const unit = r.unit.toLowerCase();
    const num = parseFirstNumber(r.value);

    // Dengue NS1 / IgM reactivity check
    if (name.includes("dengue") && (valStr.includes("reactive") || valStr.includes("positive") || valStr.includes("detected"))) {
      denguePositive = true;
    }

    // Platelets (critical < 50,000 /uL - especially crucial during Dengue in India)
    if (name.includes("platelet")) {
      const p = normalizePlateletsPerUl(r.value, r.unit);
      if (p !== null) {
        plateletsPerUl = p;
        plateletRaw = `${r.value} ${r.unit}`.trim();
        if (p < 50_000) {
          findings.push({
            testName: r.testName,
            value: plateletRaw,
            reason: "Critically low platelets (< 50,000/µL) carry a risk of bleeding and require urgent doctor/hospital evaluation.",
          });
        }
      }
    }

    // Severe anaemia (Haemoglobin < 7.0 g/dL)
    if ((name.includes("haemoglobin") || name.includes("hemoglobin") || name === "hb") && !name.includes("hba1c") && !name.includes("a1c")) {
      if (num !== null && num > 1 && num < 7.0) {
        findings.push({
          testName: r.testName,
          value: `${r.value} ${r.unit}`.trim(),
          reason: "Critically low haemoglobin (< 7 g/dL) requires urgent medical evaluation.",
        });
      }
    }

    // Critical blood glucose (> 400 or < 55 mg/dL)
    if (name.includes("glucose") || name.includes("blood sugar") || name.includes("fbs") || name.includes("rbs") || name.includes("ppbs")) {
      if (num !== null && (num < 55 || num > 400) && !unit.includes("mmol")) {
        findings.push({
          testName: r.testName,
          value: `${r.value} ${r.unit}`.trim(),
          reason: "Critically abnormal blood sugar (< 55 or > 400 mg/dL) needs urgent medical care.",
        });
      }
    }

    // Critical serum potassium (> 6.0 or < 2.8 mEq/L)
    if (name.includes("potassium") || name === "k+" || name === "k") {
      if (num !== null && (num > 6.0 || num < 2.8)) {
        findings.push({
          testName: r.testName,
          value: `${r.value} ${r.unit}`.trim(),
          reason: "Critically abnormal potassium can affect heart rhythm and requires immediate emergency care.",
        });
      }
    }

    // Critical serum sodium (< 122 or > 155 mEq/L)
    if (name.includes("sodium") || name === "na+" || name === "na") {
      if (num !== null && (num < 122 || num > 155)) {
        findings.push({
          testName: r.testName,
          value: `${r.value} ${r.unit}`.trim(),
          reason: "Critically abnormal sodium level requires urgent hospital assessment.",
        });
      }
    }

    // Severe renal elevation (Creatinine > 4.0 mg/dL)
    if (name.includes("creatinine") && !name.includes("urine") && !name.includes("ratio")) {
      if (num !== null && num > 4.0) {
        findings.push({
          testName: r.testName,
          value: `${r.value} ${r.unit}`.trim(),
          reason: "Markedly elevated serum creatinine (> 4.0 mg/dL) needs prompt medical attention.",
        });
      }
    }

    // Severe jaundice (Total Bilirubin > 10 mg/dL)
    if (name.includes("bilirubin") && name.includes("total")) {
      if (num !== null && num > 10.0) {
        findings.push({
          testName: r.testName,
          value: `${r.value} ${r.unit}`.trim(),
          reason: "Very high total bilirubin (> 10 mg/dL) needs urgent medical evaluation.",
        });
      }
    }

    // Positive cardiac Troponin
    if (name.includes("troponin") && (valStr.includes("positive") || valStr.includes("elevated") || valStr.includes("reactive"))) {
      findings.push({
        testName: r.testName,
        value: `${r.value} ${r.unit}`.trim(),
        reason: "Elevated/positive troponin requires immediate emergency cardiac evaluation (call 112).",
      });
    }
  }

  // Compound rule: Dengue positive + platelets < 1,00,000 /µL
  if (denguePositive && plateletsPerUl !== null && plateletsPerUl < 100_000 && plateletsPerUl >= 50_000) {
    findings.push({
      testName: "Dengue + Low Platelets",
      value: plateletRaw,
      reason: "Reactive dengue test with platelets below 1 lakh/µL requires urgent doctor monitoring.",
    });
  }

  return findings;
}

/**
 * Applies deterministic safety overrides to an AI-generated AnalyzedReport.
 */
export function applyMedicalGuardrails(report: AnalyzedReport): {
  report: AnalyzedReport;
  guardrailFindings: GuardrailFinding[];
} {
  const guardrailFindings = detectCriticalLabValues(report.results);
  if (guardrailFindings.length === 0) {
    return { report, guardrailFindings };
  }

  const urgentSuffix =
    report.language === "hindi"
      ? " कृपया तुरंत डॉक्टर से मिलें या नज़दीकी अस्पताल जाएँ (आपात स्थिति में 112 पर कॉल करें)।"
      : report.language === "hinglish"
        ? " Kripya turant doctor se milein ya nazdeeki hospital jayein (emergency mein 112 call karein)."
        : " Please seek urgent medical care or visit the nearest hospital today (call 112 for emergencies).";

  const hasUrgentMention = /112|hospital|urgent|turant|तुरंत|अस्पताल/i.test(report.urgencyNote);

  return {
    guardrailFindings,
    report: {
      ...report,
      redFlag: true,
      urgency: "urgent",
      urgencyNote: hasUrgentMention ? report.urgencyNote : `${report.urgencyNote}${urgentSuffix}`,
    },
  };
}
