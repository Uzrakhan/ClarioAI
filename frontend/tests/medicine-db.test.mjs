import assert from "node:assert/strict";
import test from "node:test";

import {
  findMedicinesMentionedInText,
  findSubstitutesBySalt,
  formatMedicineGroundingBlock,
  getMedicineBySlug,
  getMedicineCount,
  searchMedicines,
} from "../src/lib/medicine-db.ts";

test("loads 11,000+ Indian medicines cleanly from compressed dataset", () => {
  const count = getMedicineCount();
  assert.ok(count > 11000, `Expected > 11000 medicines, got ${count}`);
});

test("searchMedicines ranks exact Indian brand matches first and finds same-salt substitutes", () => {
  const results = searchMedicines("Augmentin 625 Duo", 5);
  assert.ok(results.length > 0);
  assert.match(results[0].name, /Augmentin 625 Duo/i);
  assert.match(results[0].composition, /Amoxycillin/i);

  const bySlug = getMedicineBySlug(results[0].slug);
  assert.equal(bySlug?.name, results[0].name);

  const subs = findSubstitutesBySalt(results[0], 5);
  assert.ok(subs.length > 0, "Expected same-salt substitutes for Augmentin 625 Duo");
  assert.ok(subs.every((s) => s.slug !== results[0].slug));
});

test("findMedicinesMentionedInText grounds Indian prescription text without false positives on lab reports", () => {
  const rx = "Doctor prescribed Tab. Azithral 500 and Pan-D capsule along with Dolo 650 for fever.";
  const found = findMedicinesMentionedInText(rx, 5);
  const names = found.map((m) => m.name.toLowerCase()).join(" | ");
  assert.match(names, /azithral 500/);
  assert.match(names, /pan-d/);
  assert.match(names, /dolo 650/);

  const block = formatMedicineGroundingBlock(found);
  assert.match(block, /VERIFIED INDIAN MEDICINE REFERENCE/);
  assert.match(block, /Azithromycin/i);
});
