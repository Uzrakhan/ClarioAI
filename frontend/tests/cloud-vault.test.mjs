import assert from "node:assert/strict";
import test from "node:test";

import { mergeReportsById, mergeThreadsById } from "../src/lib/vault-merge.ts";

test("mergeReportsById deduplicates by ID with cloud taking priority and sorts newest first", () => {
  const local = [
    {
      id: "rep_old",
      createdAt: "2026-10-01T10:00:00.000Z",
      fileName: "old.pdf",
      fileKind: "PDF",
      language: "hinglish",
      patientLabel: "Self",
      reportTitle: "Local Old",
      summary: "local",
      urgency: "routine",
      urgencyNote: "",
      redFlag: false,
      results: [],
      doctorQuestions: [],
      whatsappSummary: "",
    },
    {
      id: "rep_guest",
      createdAt: "2026-12-20T10:00:00.000Z",
      fileName: "guest.pdf",
      fileKind: "PDF",
      language: "hinglish",
      patientLabel: "Mother",
      reportTitle: "Guest Upload",
      summary: "guest",
      urgency: "soon",
      urgencyNote: "",
      redFlag: false,
      results: [],
      doctorQuestions: [],
      whatsappSummary: "",
    },
  ];

  const cloud = [
    {
      ...local[0],
      reportTitle: "Cloud Updated Old",
    },
  ];

  const merged = mergeReportsById(cloud, local);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, "rep_guest");
  assert.equal(merged[1].id, "rep_old");
  assert.equal(merged[1].reportTitle, "Cloud Updated Old");
});

test("mergeThreadsById keeps newer updatedAt version and sorts most recent first", () => {
  const local = [
    { id: "t1", title: "Local older", updatedAt: 1000, messages: [] },
    { id: "t2", title: "Local only", updatedAt: 3000, messages: [] },
  ];
  const cloud = [
    { id: "t1", title: "Cloud newer", updatedAt: 2000, messages: [] },
  ];

  const merged = mergeThreadsById(cloud, local);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, "t2");
  assert.equal(merged[1].id, "t1");
  assert.equal(merged[1].title, "Cloud newer");
});
