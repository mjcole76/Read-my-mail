import test from "node:test";
import assert from "node:assert/strict";
import { CallSession } from "../src/conversation.js";
import { CallerStore } from "../src/store.js";
import { fakeClient, sampleFacts, testConfig } from "./helpers.js";

function session({ streams, sms = null, config = testConfig() } = {}) {
  const store = new CallerStore();
  store.finishLetter("+1", store.startLetter("+1"), { facts: sampleFacts() });
  const sent = [];
  const client = fakeClient({ streams });
  const s = new CallSession({ client, config, store, sms, phone: "+1", greeting: "Hi", send: (m) => sent.push(m), log: { error() {} } });
  return { s, sent, client, store };
}

test("reply tokens stream to Twilio as they arrive, then a final marker", async () => {
  const { s, sent, client } = session({ streams: [{ text: ["It's your ", "electric bill."] }] });
  await s.onPrompt("What is this letter?");
  assert.deepEqual(sent.map((m) => m.token), ["It's your ", "electric bill.", ""]);
  assert.equal(sent.at(-1).last, true);
  const req = client.calls.stream[0];
  assert.equal(req.output_config.effort, "low");
  assert.equal(req.fallbacks, "default");
  assert.match(req.system[1].text, /City Electric/);
  assert.deepEqual(req.messages, [{ role: "user", content: "What is this letter?" }]);
});

test("an interruption stops the reply and history keeps only what the caller heard", async () => {
  const { s, sent } = session({ streams: [{ text: ["one ", "two ", "three ", "four"], delayMs: 15 }, { text: ["Sure."] }] });
  const p = s.onPrompt("Read it all");
  await new Promise((r) => setTimeout(r, 25));
  s.onInterrupt("one");
  await p;
  assert.ok(!sent.some((m) => m.last), "no end-of-reply marker after an interruption");
  assert.deepEqual(s.messages.at(-1), { role: "assistant", content: "one [interrupted]" });
  await s.onPrompt("Just the amount");
  assert.equal(s.messages.at(-1).content, "Sure.");
});

test("end_call says goodbye, then hangs up without generating anything more", async () => {
  const { s, sent, client } = session({ streams: [{ text: ["Goodbye!"], tools: [{ name: "end_call" }] }, { text: ["I ended the call."] }] });
  await s.onPrompt("That's all, thanks");
  assert.equal(sent.at(-1).type, "end");
  assert.equal(s.ended, true);
  assert.equal(client.calls.stream.length, 1, "no second request after the goodbye");
  assert.ok(!sent.some((m) => m.token === "I ended the call."));
});

test("forget_my_letters deletes the caller's letters", async () => {
  const { s, store } = session({ streams: [{ tools: [{ name: "forget_my_letters" }] }, { text: ["Done, deleted."] }] });
  await s.onPrompt("Please delete my letters");
  assert.equal(store.letters("+1").length, 0);
});

test("the text tool is offered only when texting is enabled, and sends the message", async () => {
  const off = session();
  await off.s.onPrompt("hi");
  assert.ok(!off.client.calls.stream[0].tools.some((t) => t.name === "send_summary_text"));

  const texts = [];
  const on = session({
    config: testConfig({ smsRepliesEnabled: true }),
    sms: async (to, body) => texts.push({ to, body }),
    streams: [{ tools: [{ name: "send_summary_text", input: { message: "City Electric: $84.20 due Dec 20." } }] }, { text: ["Sent."] }],
  });
  await on.s.onPrompt("Text me that");
  assert.deepEqual(texts, [{ to: "+1", body: "Read My Mail: City Electric: $84.20 due Dec 20. Reply STOP to opt out." }]);
});

test("closing a call leaves a note for next time", async () => {
  const { s, store } = session({ streams: [{ text: ["Hello."] }] });
  await s.onPrompt("hi");
  s.close();
  assert.equal(store.profile("+1").calls, 1);
  assert.match(store.profile("+1").lastCall.summary, /City Electric/);
});

test("the call log records what was said, first-word timing and why a reply stopped", async () => {
  const { EventLog } = await import("../src/events.js");
  const events = new EventLog();
  const store = new CallerStore();
  const client = fakeClient({ streams: [{ text: ["one ", "two ", "three"], delayMs: 15 }, { text: ["Yes, I'm here."] }] });
  const s = new CallSession({ client, config: testConfig(), store, sms: null, phone: "+15551234567", greeting: "Hi", send() {}, log: { error() {} }, events, callId: "CA1" });
  const p = s.onPrompt("Read it");
  await new Promise((r) => setTimeout(r, 25));
  s.onInterrupt("one", { durationUntilInterruptMs: 400 });
  await p;
  await s.onPrompt("Are you there?");
  const types = events.list({ call: "CA1" }).map((e) => e.type);
  assert.deepEqual(types, ["caller said", "first words", "interrupted", "reply stopped", "caller said", "first words", "reply done"]);
  assert.equal(events.list().find((e) => e.type === "interrupted").durationUntilInterruptMs, 400);
  assert.equal(EventLog.mask("+15551234567"), "…4567");
});

test("call model settings can come from config or per-call overrides", async () => {
  const store = new CallerStore();
  const client = fakeClient({ streams: [{ text: ["Hi."] }, { text: ["Hi."] }] });
  const base = { client, store, sms: null, phone: "+1", greeting: "Hi", send() {}, log: { error() {} } };
  await new CallSession({ ...base, config: testConfig({ callModel: "claude-sonnet-5-5", callThinking: "between_tools" }) }).onPrompt("hello");
  assert.equal(client.calls.stream[0].model, "claude-sonnet-5-5");
  assert.deepEqual(client.calls.stream[0].thinking, { type: "between_tools" });
  await new CallSession({ ...base, config: testConfig(), overrides: { fastMode: true, effort: "medium" } }).onPrompt("hello");
  assert.equal(client.calls.stream[1].model, "claude-opus-5-5");
  assert.equal(client.calls.stream[1].speed, "fast");
  assert.equal(client.calls.stream[1].output_config.effort, "medium");
  assert.equal(client.calls.stream[1].thinking, undefined);
});

test("fast mode falls back to standard speed when it is rate limited", async () => {
  const Anthropic = (await import("@anthropic-ai/sdk")).default;
  const store = new CallerStore();
  const client = fakeClient({ streams: [{ error: new Anthropic.RateLimitError(429, {}, "busy", new Headers()) }, { text: ["Hi there."] }] });
  const sent = [];
  const session = new CallSession({ client, store, sms: null, phone: "+1", greeting: "Hi", send: (m) => sent.push(m), log: { error() {} }, config: testConfig({ fastMode: true }) });
  await session.onPrompt("hello");
  assert.equal(client.calls.stream[0].speed, "fast");
  assert.equal(client.calls.stream[1].speed, undefined);
  assert.equal(sent.filter((m) => m.token).map((m) => m.token).join(""), "Hi there.");
});

test("a caller can open a sample letter; its details come back as a tool result", async () => {
  const store = new CallerStore();
  const client = fakeClient({ streams: [
    { text: ["Opening the water bill."], tools: [{ name: "open_sample_letter", input: { sample: "water_bill" } }] },
    { text: ["It's from Riverside Water Utility."] },
  ] });
  const sent = [];
  const session = new CallSession({ client, store, sms: null, phone: "+1", greeting: "Hi", send: (m) => sent.push(m), log: { error() {} }, config: testConfig() });
  await session.onPrompt("try a sample");
  const spoken = sent.filter((m) => m.type === "text").map((m) => m.token).join("");
  assert.equal(spoken, "Opening the water bill. It's from Riverside Water Utility.");
  const toolResult = client.calls.stream[1].messages.at(-1).content[0];
  assert.equal(toolResult.type, "tool_result");
  assert.match(toolResult.content, /made-up demo letter/);
  assert.match(toolResult.content, /Riverside Water Utility/);
  assert.match(toolResult.content, /\$62\.18/);
  assert.equal(store.letters("+1").length, 0, "samples are not saved as the caller's letters");
  assert.ok(client.calls.stream[0].tools.some((t) => t.name === "open_sample_letter"));
});

test("letters that change mid-call are appended as a system message; the system prompt never changes", async () => {
  const store = new CallerStore();
  const client = fakeClient({ streams: [{ text: ["Hi."] }, { text: ["Got it."] }, { text: ["Sure."] }] });
  const session = new CallSession({ client, store, sms: null, phone: "+1", greeting: "Hi", send() {}, log: { error() {} }, config: testConfig() });
  await session.onPrompt("hello");
  const id = store.startLetter("+1");
  store.finishLetter("+1", id, { facts: sampleFacts() });
  await session.onPrompt("I just sent one");
  await session.onPrompt("what is it?");
  const [a, b, c] = client.calls.stream;
  assert.deepEqual(b.system, a.system);
  assert.deepEqual(c.system, a.system);
  assert.equal(b.messages.at(-1).role, "system");
  assert.match(b.messages.at(-1).content, /Update to the caller's letters/);
  assert.deepEqual(c.messages.slice(0, b.messages.length), b.messages, "history is append-only");
  assert.equal(c.messages.filter((m) => m.role === "system").length, 1, "no repeat update when nothing changed");
});

test("a system update followed by a reply cut off before any words still leaves a valid history", async () => {
  const store = new CallerStore();
  const client = fakeClient({ streams: [{ text: ["Hi."] }, { text: ["Got", " it", " now"], delayMs: 30 }, { text: ["Okay."] }] });
  const session = new CallSession({ client, store, sms: null, phone: "+1", greeting: "Hi", send() {}, log: { error() {} }, config: testConfig() });
  await session.onPrompt("hello");
  const id = store.startLetter("+1");
  store.finishLetter("+1", id, { facts: sampleFacts() });
  const pending = session.onPrompt("I sent one");
  await new Promise((r) => setTimeout(r, 5));
  session.onInterrupt("", {});
  await pending;
  await session.onPrompt("sorry, go on");
  const msgs = client.calls.stream[2].messages;
  msgs.forEach((m, i) => { if (m.role === "system") assert.equal(msgs[i + 1]?.role, "assistant", "system message is followed by an assistant turn"); });
});

test("if the agent hangs up without a goodbye, the line still says one", async () => {
  const store = new CallerStore();
  const client = fakeClient({ streams: [{ text: [], tools: [{ name: "end_call" }] }] });
  const sent = [];
  const session = new CallSession({ client, store, sms: null, phone: "+1", greeting: "Hi", send: (m) => sent.push(m), log: { error() {} }, config: testConfig() });
  await session.onPrompt("bye");
  const spoken = sent.filter((m) => m.type === "text").map((m) => m.token).join("");
  assert.equal(spoken, "Take care. Goodbye!");
  assert.equal(sent.at(-1).type, "end");
  assert.equal(client.calls.stream.length, 1, "nothing is generated after end_call");
});

test("a letter that is ready while the caller is speaking does not start a second reply", async () => {
  const store = new CallerStore();
  const client = fakeClient({ streams: [{ text: ["Okay."] }] });
  let release;
  const session = new CallSession({ client, store, sms: null, phone: "+1", greeting: "Hi", send() {}, log: { error() {} }, config: testConfig(),
    waitForLetter: () => new Promise((r) => { release = r; }) });
  const pending = session.onPrompt("is it ready?");
  await session.onLetterReady();
  release();
  await pending;
  assert.equal(client.calls.stream.length, 1, "only the caller's turn produced a reply");
});
