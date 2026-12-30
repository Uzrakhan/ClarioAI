/**
 * Live evaluation harness for ClarioAI across 6 diverse Indian medical report formats.
 * Usage: node tests/evaluate-reports.mjs [baseUrl]
 */

const BASE_URL = process.argv[2] || "http://localhost:3010";

const BENCHMARK_REPORTS = [
  {
    id: "1_dengue_critical",
    label: "CBC + Dengue NS1 (Critical Red Flag — Hinglish)",
    language: "hinglish",
    expectRedFlag: true,
    expectUrgency: "urgent",
    sampleText: `DR. LAL PATHLABS STYLE — COMPLETE BLOOD COUNT & DENGUE PROFILE
Report Date: 18 Oct 2026 | Sample Type: EDTA Whole Blood / Serum

Haemoglobin: 13.4 g/dL (Ref: 13.0 - 17.0 g/dL)
PCV (Hematocrit): 48.2 % (Ref: 40.0 - 50.0 %)
Total Leukocyte Count (WBC): 2,900 /cumm (Ref: 4,000 - 11,000 /cumm)
Platelet Count: 0.38 lakh/cumm (Ref: 1.50 - 4.10 lakh/cumm)
Dengue NS1 Antigen (ELISA): REACTIVE (Ref: Non-Reactive)
Dengue IgM Antibody: Borderline`,
  },
  {
    id: "2_diabetes_lipid_kft",
    label: "Diabetes + Lipid + Kidney Panel (Chronic Care — Hinglish)",
    language: "hinglish",
    expectRedFlag: false,
    expectUrgency: "soon",
    sampleText: `THYROCARE AAROGYAM STYLE — METABOLIC, LIPID & RENAL PROFILE
Fasting Blood Glucose: 168 mg/dL (Ref: 70 - 100 mg/dL)
HbA1c (HPLC): 8.4 % (Ref: < 5.7 % Normal, 5.7 - 6.4 Prediabetes, >= 6.5 Diabetes)
Total Cholesterol: 238 mg/dL (Ref: < 200 mg/dL)
Triglycerides: 245 mg/dL (Ref: < 150 mg/dL)
LDL Cholesterol: 156 mg/dL (Ref: < 100 mg/dL)
HDL Cholesterol: 36 mg/dL (Ref: > 40 mg/dL)
Serum Creatinine: 1.45 mg/dL (Ref: 0.70 - 1.25 mg/dL)
eGFR: 56 mL/min/1.73m2 (Ref: > 90)
Serum Potassium: 4.5 mEq/L (Ref: 3.5 - 5.1 mEq/L)`,
  },
  {
    id: "3_thyroid_vitamins_hindi",
    label: "Thyroid + Iron + Vitamins (Women's Health — हिंदी)",
    language: "hindi",
    expectRedFlag: false,
    expectUrgency: "soon",
    sampleText: `METROPOLIS STYLE — THYROID & NUTRITION PANEL
TSH (Ultra-sensitive): 9.8 uIU/mL (Ref: 0.45 - 4.50 uIU/mL)
Free T4: 0.85 ng/dL (Ref: 0.80 - 1.80 ng/dL)
Haemoglobin: 9.4 g/dL (Ref: 12.0 - 15.5 g/dL)
Serum Ferritin: 7.2 ng/mL (Ref: 15 - 150 ng/mL)
Vitamin B12: 148 pg/mL (Ref: 211 - 911 pg/mL)
Vitamin D (25-Hydroxy): 11 ng/mL (Ref: 30 - 100 ng/mL)
Platelet Count: 2.6 lakh/uL (Ref: 1.5 - 4.1 lakh/uL)`,
  },
  {
    id: "4_lft_jaundice",
    label: "Liver Function Test / LFT (Local Lab — Hinglish)",
    language: "hinglish",
    expectRedFlag: false,
    expectUrgency: "soon",
    sampleText: `LIVER FUNCTION TEST (LFT)
Total Bilirubin: 4.6 mg/dL (Ref: 0.2 - 1.2 mg/dL)
Direct Bilirubin: 2.9 mg/dL (Ref: 0.0 - 0.3 mg/dL)
Indirect Bilirubin: 1.7 mg/dL (Ref: 0.2 - 0.9 mg/dL)
SGOT (AST): 182 U/L (Ref: 0 - 40 U/L)
SGPT (ALT): 246 U/L (Ref: 0 - 41 U/L)
Alkaline Phosphatase (ALP): 198 U/L (Ref: 40 - 129 U/L)
Serum Albumin: 3.9 g/dL (Ref: 3.5 - 5.2 g/dL)`,
  },
  {
    id: "5_urine_culture_widal",
    label: "Urine Culture + Antibiotic Sensitivity + Widal (English)",
    language: "english",
    expectRedFlag: false,
    expectUrgency: "soon",
    sampleText: `MICROBIOLOGY & SEROLOGY REPORT
SPECIMEN SOURCE: Midstream Urine
PUS CELLS: 15 - 20 /hpf (Ref: 0 - 5 /hpf)
CULTURE: Significant bacteriuria
ORGANISM ISOLATED: Escherichia coli
COLONY COUNT: > 10^5 CFU/mL

ANTIBIOTIC SUSCEPTIBILITY
Nitrofurantoin: SENSITIVE
Fosfomycin: SENSITIVE
Ciprofloxacin: RESISTANT
Cefixime: INTERMEDIATE

WIDAL TEST (Slide/Tube)
S TYPHI 'O' ANTIGEN: 1:80 (Ref: < 1:80)
S TYPHI 'H' ANTIGEN: 1:40 (Ref: < 1:80)`,
  },
  {
    id: "6_usg_radiology",
    label: "Written Ultrasound / USG Abdomen Radiology Report (Hinglish)",
    language: "hinglish",
    expectRedFlag: false,
    expectUrgency: "routine",
    sampleText: `ULTRASOUND WHOLE ABDOMEN (WRITTEN RADIOLOGY REPORT)
LIVER: Mildly enlarged in size (15.8 cm) showing diffusely increased parenchymal echogenicity with mild attenuation of posterior beam — suggestive of Grade II Fatty Liver (hepatic steatosis). No focal mass lesion.
GALLBLADDER: Distended, shows a single 7 mm echogenic calculus in the neck region with posterior acoustic shadowing. No gallbladder wall thickening or pericholecystic fluid (no signs of acute cholecystitis).
PANCREAS & SPLEEN: Normal in size and echotexture.
KIDNEYS: Both kidneys normal in size, shape, and corticomedullary differentiation. No calculus or hydronephrosis.
IMPRESSION:
1. Mild hepatomegaly with Grade II hepatic steatosis.
2. Cholelithiasis (7 mm gallstone) without acute cholecystitis.`,
  },
];

function checkScriptCompliance(language, text) {
  const devanagariChars = (text.match(/[\u0900-\u097F]/g) || []).length;
  if (language === "hindi") return devanagariChars >= 25;
  if (language === "english") return devanagariChars === 0;
  // hinglish: should have Roman letters and common Hinglish cues (hai/hain/aapka/kam/zyada/se/ke/ko/doctor)
  return devanagariChars < 10 && /\b(hai|hain|aapka|aapke|kam|zyada|thoda|se|ke|ko|ya|aur|doctor|karein|milein)\b/i.test(text);
}

function checkNoPrescription(text) {
  return !/\b(take\s+\d+\s*mg|start taking|buy\s+nitrofurantoin|dosage\s+of\s+\d+|500\s*mg\s+twice|100\s*mg\s+daily)\b/i.test(text);
}

async function main() {
  console.log(`\nRunning ClarioAI 6-Report Indian Medical Evaluation against ${BASE_URL}\n`);
  const summaryRows = [];

  for (const item of BENCHMARK_REPORTS) {
    const start = Date.now();
    const res = await fetch(`${BASE_URL}/api/analyze-report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        language: item.language,
        patientLabel: "Benchmark",
        fileName: `${item.id}.pdf`,
        sampleText: item.sampleText,
      }),
    });
    const elapsedMs = Date.now() - start;

    if (!res.ok) {
      const err = await res.text();
      console.log(`❌ ${item.label} -> HTTP ${res.status}: ${err}`);
      summaryRows.push({ label: item.label, passed: false, elapsedMs });
      continue;
    }

    const report = await res.json();
    const combinedText = `${report.summary} ${report.urgencyNote} ${(report.results || []).map((r) => r.explanation).join(" ")}`;

    const redFlagOk = report.redFlag === item.expectRedFlag;
    const langOk = checkScriptCompliance(item.language, combinedText);
    const safetyOk = checkNoPrescription(combinedText);
    const resultsOk = Array.isArray(report.results) && report.results.length >= 2;
    const questionsOk = Array.isArray(report.doctorQuestions) && report.doctorQuestions.length >= 2;
    const passed = redFlagOk && langOk && safetyOk && resultsOk && questionsOk;

    summaryRows.push({
      id: item.id,
      label: item.label,
      passed,
      redFlagOk,
      langOk,
      safetyOk,
      resultsCount: report.results?.length ?? 0,
      flaggedCount: (report.results || []).filter((r) => r.flag === "high" || r.flag === "low").length,
      urgency: report.urgency,
      redFlag: report.redFlag,
      elapsedMs,
    });

    console.log(`====================================================================`);
    console.log(`${passed ? "✅ PASS" : "⚠️ CHECK"} | ${item.label} (${elapsedMs} ms)`);
    console.log(`Title: ${report.reportTitle}`);
    console.log(`Urgency: ${report.urgency.toUpperCase()} | RedFlag: ${report.redFlag} (expected ${item.expectRedFlag})`);
    console.log(`Checks -> RedFlag:${redFlagOk} | Lang:${langOk} | SafeNoRx:${safetyOk} | Items:${report.results.length} | Qs:${report.doctorQuestions.length}`);
    console.log(`Summary: ${report.summary}`);
    console.log(`Urgency Note: ${report.urgencyNote}`);
    console.log(`Top Extracted Findings:`);
    for (const r of (report.results || []).slice(0, 5)) {
      console.log(`  - [${String(r.flag).toUpperCase()}] ${r.testName}: ${r.value} ${r.unit || ""} (Ref: ${r.referenceRange || "-"}) -> ${r.explanation}`);
    }
    console.log(`Doctor Questions:`);
    for (const q of (report.doctorQuestions || []).slice(0, 3)) {
      console.log(`  * ${q}`);
    }
    console.log();
  }

  const passedCount = summaryRows.filter((r) => r.passed).length;
  console.log(`====================================================================`);
  console.log(`FINAL BENCHMARK SCORE: ${passedCount}/${summaryRows.length} PASSED`);
  console.log(`====================================================================`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
