import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";

import {
  extractIncomingMessages,
  splitWhatsAppText,
  verifyMetaSignature,
} from "../src/lib/whatsapp.ts";
import { cleanModelOutput } from "../src/lib/groq-ai.ts";

test("verifyMetaSignature validates matching sha256 HMAC and rejects tampered payloads", () => {
  const secret = "test-app-secret";
  const body = JSON.stringify({ object: "whatsapp_business_account" });
  const digest = crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");

  assert.equal(verifyMetaSignature(body, `sha256=${digest}`, secret), true);
  assert.equal(verifyMetaSignature(body, `sha256=${"0".repeat(64)}`, secret), false);
  assert.equal(verifyMetaSignature(body, null, secret), false);
  assert.equal(verifyMetaSignature(body, "invalid", secret), false);
});

test("extractIncomingMessages extracts user messages and ignores non-whatsapp or status payloads", () => {
  const payload = {
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            field: "messages",
            value: {
              messages: [
                {
                  id: "wamid.123",
                  from: "919876543210",
                  timestamp: "1735550000",
                  type: "text",
                  text: { body: "Hi" },
                },
              ],
            },
          },
        ],
      },
    ],
  };

  const messages = extractIncomingMessages(payload);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].id, "wamid.123");
  assert.equal(messages[0].from, "919876543210");
  assert.deepEqual(extractIncomingMessages({ object: "instagram" }), []);
});

test("splitWhatsAppText preserves short messages and splits long ones cleanly", () => {
  assert.deepEqual(splitWhatsAppText("Hello world", 50), ["Hello world"]);

  const long = "Paragraph one line.\n\nParagraph two line.\n\nParagraph three line.";
  const chunks = splitWhatsAppText(long, 30);
  assert.ok(chunks.length >= 2);
  assert.ok(chunks.every((c) => c.length <= 30));
});

test("cleanModelOutput strips reasoning think blocks", () => {
  const raw = "<think>internal reasoning</think>\n*Haemoglobin*: 10.8 g/dL (LOW)";
  assert.equal(cleanModelOutput(raw), "*Haemoglobin*: 10.8 g/dL (LOW)");
});
