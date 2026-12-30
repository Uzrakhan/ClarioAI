import assert from "node:assert/strict";
import test from "node:test";

import {
  applyMedicalGuardrails,
  detectCriticalLabValues,
  normalizePlateletsPerUl,
} from "../src/lib/medical-guardrails.ts";

test("normalizePlateletsPerUl handles Indian lakh, thousand, and full counts", () => {
  assert.equal(normalizePlateletsPerUl("0.38", "lakh/uL"), 38000);
  assert.equal(normalizePlateletsPerUl("1.8", "lakhs/cumm"), 180000);
  assert.equal(normalizePlateletsPerUl("38,000", "/uL"), 38000);
  assert.equal(normalizePlateletsPerUl("42", "x10^3/uL"), 42000);
});

test("detectCriticalLabValues catches low platelets, severe anaemia, and dengue compound risk", () => {
  const dengueFindings = detectCriticalLabValues([
    { testName: "Dengue NS1 Antigen", value: "REACTIVE", unit: "", referenceRange: "Non-Reactive", flag: "high", explanation: "" },
    { testName: "Platelet Count", value: "0.75", unit: "lakh/uL", referenceRange: "1.5 - 4.1 lakh/uL", flag: "low", explanation: "" },
  ]);
  assert.ok(dengueFindings.some((f) => f.testName.includes("Dengue")));

  const severePlateletFindings = detectCriticalLabValues([
    { testName: "Platelet Count", value: "38,000", unit: "/uL", referenceRange: "150,000 - 410,000", flag: "low", explanation: "" },
  ]);
  assert.equal(severePlateletFindings.length, 1);

  const normalFindings = detectCriticalLabValues([
    { testName: "Haemoglobin", value: "10.8", unit: "g/dL", referenceRange: "12.0 - 15.5", flag: "low", explanation: "" },
    { testName: "Platelet Count", value: "2.4", unit: "lakh/uL", referenceRange: "1.5 - 4.1", flag: "normal", explanation: "" },
  ]);
  assert.equal(normalFindings.length, 0);
});

test("applyMedicalGuardrails upgrades missed critical reports to urgent redFlag", () => {
  const mockReport = {
    id: "rep_1",
    createdAt: new Date().toISOString(),
    fileName: "dengue.pdf",
    fileKind: "PDF",
    language: "hinglish",
    patientLabel: "Self",
    reportTitle: "CBC & Dengue",
    summary: "Platelets are low.",
    urgency: "soon",
    urgencyNote: "Doctor ko dikha dein.",
    redFlag: false,
    results: [
      { testName: "Platelet Count", value: "38,000", unit: "/uL", referenceRange: "150,000-410,000", flag: "low", explanation: "Low" },
    ],
    doctorQuestions: [],
    whatsappSummary: "",
  };

  const { report, guardrailFindings } = applyMedicalGuardrails(mockReport);
  assert.equal(guardrailFindings.length, 1);
  assert.equal(report.redFlag, true);
  assert.equal(report.urgency, "urgent");
  assert.match(report.urgencyNote, /112|hospital|turant/i);
});
