import assert from "node:assert/strict";
import test from "node:test";

import { redactMedicalPii } from "../src/lib/pii-redact.ts";

test("redactMedicalPii removes Indian phone numbers, emails, ABHA/Aadhaar IDs, and patient name headers while keeping lab values", () => {
  const input = `Patient Name: Ramesh Kumar Sharma
Mobile: +91 98765 43210
Email: ramesh.sharma@gmail.com
ABHA No: 12-3456-7890-1234
Aadhaar: 4321 8765 1098
Haemoglobin: 10.8 g/dL (Ref: 12.0 - 15.5 g/dL)
Platelet Count: 2.4 lakh/uL (Ref: 1.5 - 4.1 lakh/uL)`;

  const output = redactMedicalPii(input);

  assert.ok(!output.includes("Ramesh Kumar Sharma"));
  assert.ok(!output.includes("98765 43210"));
  assert.ok(!output.includes("ramesh.sharma@gmail.com"));
  assert.ok(!output.includes("12-3456-7890-1234"));
  assert.ok(!output.includes("4321 8765 1098"));

  // Lab numbers must remain intact!
  assert.ok(output.includes("Haemoglobin: 10.8 g/dL (Ref: 12.0 - 15.5 g/dL)"));
  assert.ok(output.includes("Platelet Count: 2.4 lakh/uL (Ref: 1.5 - 4.1 lakh/uL)"));
});
