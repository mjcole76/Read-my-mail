import test from "node:test";
import assert from "node:assert/strict";
import { CallerStore } from "../src/store.js";
import { greetingFor, callerContext } from "../src/prompts.js";
import { sampleFacts } from "./helpers.js";

test("letters expire after the TTL and only the newest three are kept", () => {
  let t = 0;
  const s = new CallerStore({ ttlHours: 1, now: () => t });
  for (let i = 0; i < 4; i++) s.finishLetter("+1", s.startLetter("+1"), { facts: sampleFacts({ sender: `S${i}` }) });
  assert.deepEqual(s.letters("+1").map((l) => l.facts.sender), ["S1", "S2", "S3"]);
  t = 3600_001;
  assert.equal(s.letters("+1").length, 0);
});

test("forget removes letters and call notes", () => {
  const s = new CallerStore();
  s.finishLetter("+1", s.startLetter("+1"), { facts: sampleFacts() });
  s.recordCall("+1", "talked");
  s.forget("+1");
  assert.equal(s.letters("+1").length, 0);
  assert.equal(s.profile("+1").calls, 0);
});

test("the greeting names the sender, admits a failed read, and welcomes returning callers", () => {
  const s = new CallerStore();
  assert.match(greetingFor({ letters: [], profile: s.profile("+1") }), /Text me a photo.*hear an example first\?/);
  s.finishLetter("+1", s.startLetter("+1"), { facts: sampleFacts() });
  assert.match(greetingFor({ letters: s.letters("+1"), profile: s.profile("+1") }), /letter from City Electric/);
  s.recordCall("+1", "x");
  assert.match(greetingFor({ letters: s.letters("+1"), profile: s.profile("+1") }), /welcome back/i);
  s.finishLetter("+1", s.startLetter("+1"), { facts: sampleFacts({ scam_risk: "high", sender: "Tax Recovery Office" }) });
  assert.match(greetingFor({ letters: s.letters("+1"), profile: s.profile("+1") }), /strong signs of a scam/);
  s.finishLetter("+1", s.startLetter("+1"), { error: "blurry" });
  assert.match(greetingFor({ letters: s.letters("+1"), profile: s.profile("+1") }), /couldn't read/);
});

test("caller context carries unreadable parts and says when texting is unavailable", () => {
  const s = new CallerStore();
  s.finishLetter("+1", s.startLetter("+1"), { facts: sampleFacts({ readable: "partial", unreadable_parts: ["the amount due is blurred"] }) });
  const ctx = callerContext({ letters: s.letters("+1"), profile: s.profile("+1"), greeting: "Hi", smsEnabled: false });
  assert.match(ctx, /the amount due is blurred/);
  assert.match(ctx, /do not offer to send a text/);
});

test("caller context states today's date with the weekday", async () => {
  const { todayText } = await import("../src/prompts.js");
  assert.equal(todayText(new Date("2026-12-27T20:00:00Z")), "Sunday, December 27, 2026");
  const ctx = callerContext({ letters: [], profile: { calls: 0 }, greeting: "Hi", smsEnabled: false, now: new Date("2026-12-27T20:00:00Z") });
  assert.match(ctx, /Today is Sunday, December 27, 2026/);
});

test("sample letters: page text and facts agree, and dates move with today", async () => {
  const { allSamples, sampleLetter } = await import("../src/samples.js");
  const now = Date.parse("2027-02-08T18:00:00Z");
  for (const s of allSamples(now)) {
    for (const a of s.facts.amounts) assert.ok(s.facts.full_text.includes(a.amount), `${s.id}: ${a.amount} is printed`);
    for (const p of s.facts.phone_numbers) assert.ok(s.facts.full_text.includes(p.number), `${s.id}: ${p.number} is printed`);
    for (const r of s.facts.reference_numbers) assert.ok(s.facts.full_text.includes(r.value), `${s.id}: ${r.value} is printed`);
  }
  assert.equal(sampleLetter("water_bill", now).facts.due_dates[0].date, "February 20, 2027");
  assert.equal(sampleLetter("scam_notice", now).facts.scam_risk, "high");
  assert.equal(sampleLetter("nope"), null);
});

test("the greeting never ends with words a caller would repeat straight back (Twilio's echo filter drops them)", () => {
  const g = greetingFor({ letters: [], profile: { calls: 0 } });
  assert.doesNotMatch(g, /try a sample/i);
});
