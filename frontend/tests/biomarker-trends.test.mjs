import assert from "node:assert/strict";
import test from "node:test";

import {
  buildBiomarkerTrends,
  canonicalizeBiomarker,
  parseReferenceBounds,
  previousReadingsForReport,
} from "../src/lib/biomarker-trends.ts";

test("canonicalizeBiomarker merges Indian lab naming variants cleanly", () => {
  assert.equal(canonicalizeBiomarker("HbA1c (HPLC)").key, "hba1c");
  assert.equal(canonicalizeBiomarker("Haemoglobin").key, "haemoglobin");
  assert.equal(canonicalizeBiomarker("Hemoglobin").key, "haemoglobin");
  assert.equal(canonicalizeBiomarker("TSH (Ultra-sensitive)").key, "tsh");
  assert.equal(canonicalizeBiomarker("Vitamin D (25-Hydroxy)").key, "vitamin_d");
  assert.equal(canonicalizeBiomarker("SGOT (AST)").key, "sgot");
});

test("parseReferenceBounds handles range, below, and above strings", () => {
  assert.deepEqual(parseReferenceBounds("12.0 - 15.5 g/dL"), { min: 12, max: 15.5 });
  assert.deepEqual(parseReferenceBounds("below 100 mg/dL"), { min: 0, max: 100 });
  assert.deepEqual(parseReferenceBounds("> 40 mg/dL"), { min: 40, max: null });
});

test("buildBiomarkerTrends tracks chronological improvement and computes previous readings", () => {
  const older = {
    id: "rep_1",
    createdAt: "2026-08-01T10:00:00.000Z",
    fileName: "aug.pdf",
    fileKind: "PDF",
    language: "hinglish",
    patientLabel: "Father",
    reportTitle: "August Sugar Panel",
    summary: "",
    urgency: "soon",
    urgencyNote: "",
    redFlag: false,
    results: [
      { testName: "HbA1c (HPLC)", value: "8.4", unit: "%", referenceRange: "< 5.7 %", flag: "high", explanation: "" },
      { testName: "Platelet Count", value: "210,000", unit: "/uL", referenceRange: "150,000 - 410,000", flag: "normal", explanation: "" },
    ],
    doctorQuestions: [],
    whatsappSummary: "",
  };

  const newer = {
    ...older,
    id: "rep_2",
    createdAt: "2026-12-01T10:00:00.000Z",
    fileName: "dec.pdf",
    reportTitle: "December Sugar Panel",
    results: [
      { testName: "HbA1c", value: "7.1", unit: "%", referenceRange: "< 5.7 %", flag: "high", explanation: "" },
      { testName: "Platelets", value: "2.4", unit: "lakh/uL", referenceRange: "1.5 - 4.1", flag: "normal", explanation: "" },
    ],
  };

  const trends = buildBiomarkerTrends([newer, older], "Father");
  const hba1c = trends.find((s) => s.key === "hba1c");
  assert.ok(hba1c);
  assert.equal(hba1c.points.length, 2);
  assert.equal(hba1c.delta, -1.3);
  assert.equal(hba1c.direction, "improved");

  const prev = previousReadingsForReport(newer, [newer, older]);
  assert.equal(prev["HbA1c"].delta, -1.3);
});
