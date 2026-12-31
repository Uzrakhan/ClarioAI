import assert from "node:assert/strict";
import test from "node:test";

import { compactMedicalPdfText } from "../src/lib/pdf-extract.ts";

test("compactMedicalPdfText strips repeated lab page headers and condenses huge multi-page PDFs under token budget", () => {
  const repeatedHeader = "DR LAL PATHLABS NABL ACCREDITED LABORATORY NEW DELHI";
  const pages = [];
  for (let i = 1; i <= 200; i++) {
    pages.push(
      `${repeatedHeader}\nPage ${i} of 200\nBiomarker Panel Test #${i}: ${(10 + i * 0.1).toFixed(1)} mg/dL (Ref: 12.0 - 15.5)\nThis is an electronically signed report`,
    );
  }
  const huge = pages.join("\n");

  const { text, truncated } = compactMedicalPdfText(huge, 6000);
  assert.equal(truncated, true);
  assert.ok(text.length <= 6050, `Expected compacted length <= 6050, got ${text.length}`);
  assert.ok(text.includes("Biomarker Panel Test #1:"));
  assert.equal((text.match(/DR LAL PATHLABS/g) || []).length, 1);
  assert.ok(!text.includes("Page 1 of 200"));
});
