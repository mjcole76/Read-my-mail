import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { readLetter, prepareImage, LetterReadError, FALLBACK_BETA } from "../src/letter-reader.js";
import { fakeClient, sampleFacts } from "./helpers.js";

const photo = (w, h) => sharp({ create: { width: w, height: h, channels: 3, background: "#ffffff" } }).png().toBuffer();

test("a large photo is scaled to 1568 px and sent as JPEG", async () => {
  const img = await prepareImage(await photo(4000, 3000));
  const meta = await sharp(Buffer.from(img.data, "base64")).metadata();
  assert.equal(img.mediaType, "image/jpeg");
  assert.equal(Math.max(meta.width, meta.height), 1568);
});

test("readLetter asks for structured JSON on the configured model, with fallbacks, and returns the facts", async () => {
  const facts = sampleFacts();
  const client = fakeClient({ created: [{ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(facts) }] }] });
  const out = await readLetter(client, await photo(800, 1000), { model: "claude-opus-5-5", effort: "high" });
  assert.deepEqual(out, facts);
  const req = client.calls.create[0];
  assert.equal(req.model, "claude-opus-5-5");
  assert.equal(req.output_config.format.type, "json_schema");
  assert.equal(req.output_config.effort, "high");
  assert.deepEqual(req.betas, [FALLBACK_BETA]);
  assert.equal(req.fallbacks, "default");
  assert.equal(req.messages[0].content[0].type, "image");
});

test("a refused or garbled reading is an error, never empty facts", async () => {
  const refused = fakeClient({ created: [{ stop_reason: "refusal", content: [] }] });
  await assert.rejects(readLetter(refused, await photo(100, 100), { model: "m" }), LetterReadError);
  const garbled = fakeClient({ created: [{ stop_reason: "end_turn", content: [{ type: "text", text: "{not json" }] }] });
  await assert.rejects(readLetter(garbled, await photo(100, 100), { model: "m" }), LetterReadError);
});

test("fast reading asks for fast mode, and falls back to standard speed if fast mode is busy", async () => {
  const Anthropic = (await import("@anthropic-ai/sdk")).default;
  const sharp = (await import("sharp")).default;
  const image = await sharp({ create: { width: 400, height: 500, channels: 3, background: "#fff" } }).jpeg().toBuffer();
  const ok = { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(sampleFacts()) }] };
  const client = fakeClient({ created: [new Anthropic.RateLimitError(429, {}, "busy", new Headers()), ok] });
  const facts = await readLetter(client, image, { model: "claude-opus-5-5", fast: true });
  assert.equal(facts.sender, sampleFacts().sender);
  assert.equal(client.calls.create[0].speed, "fast");
  assert.equal(client.calls.create[1].speed, undefined);
});
