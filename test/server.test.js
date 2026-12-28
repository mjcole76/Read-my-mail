import test from "node:test";
import assert from "node:assert/strict";
import twilio from "twilio";
import sharp from "sharp";
import { buildApp } from "../src/server.js";
import { CallerStore } from "../src/store.js";
import { fakeClient, sampleFacts, testConfig } from "./helpers.js";

const form = (o) => new URLSearchParams(o).toString();
const formHeaders = { "content-type": "application/x-www-form-urlencoded" };

test("an incoming call is greeted and handed to Conversation Relay over wss", async () => {
  const store = new CallerStore();
  store.finishLetter("+15551234567", store.startLetter("+15551234567"), { facts: sampleFacts({ sender: "Smith & Sons" }) });
  const app = buildApp({ config: testConfig(), client: fakeClient(), store, logger: false });
  const res = await app.inject({ method: "POST", url: "/voice", headers: formHeaders, payload: form({ From: "+15551234567", CallSid: "CA1" }) });
  assert.equal(res.statusCode, 200);
  assert.match(res.body, /<ConversationRelay url="wss:\/\/rmm\.example\.com\/ws"/);
  assert.match(res.body, /welcomeGreeting="[^"]*Smith &amp; Sons/);
  assert.match(res.body, /<Parameter name="caller" value="\+15551234567"\/>/);
  assert.match(res.body, /interruptSensitivity="medium"/);
  assert.match(res.body, /ignoreBackchannel="true"/);
  assert.match(res.body, /echoPromptFiltering="true"/);
});

test("webhooks without a valid Twilio signature are refused; signed ones pass", async () => {
  const config = testConfig({ validateSignatures: true });
  const app = buildApp({ config, client: fakeClient(), logger: false });
  const params = { From: "+1555", CallSid: "CA2" };
  const bad = await app.inject({ method: "POST", url: "/voice", headers: formHeaders, payload: form(params) });
  assert.equal(bad.statusCode, 403);
  const signature = twilio.getExpectedTwilioSignature("secret", "https://rmm.example.com/voice", params);
  const good = await app.inject({ method: "POST", url: "/voice", headers: { ...formHeaders, "x-twilio-signature": signature }, payload: form(params) });
  assert.equal(good.statusCode, 200);
});

test("a texted photo is read in the background and becomes the caller's letter", async () => {
  const facts = sampleFacts({ sender: "County Tax Office" });
  const client = fakeClient({ created: [{ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(facts) }] }] });
  const store = new CallerStore();
  const image = await sharp({ create: { width: 600, height: 800, channels: 3, background: "#fff" } }).jpeg().toBuffer();
  const app = buildApp({ config: testConfig(), client, store, getMedia: async () => image, logger: false });
  const res = await app.inject({
    method: "POST", url: "/sms", headers: formHeaders,
    payload: form({ From: "+1777", NumMedia: "1", MediaUrl0: "https://api.twilio.com/m/1", MediaContentType0: "image/jpeg" }),
  });
  assert.equal(res.statusCode, 200);
  assert.doesNotMatch(res.body, /<Message>/, "no text reply while texting is off");
  for (let i = 0; i < 50 && store.latestLetter("+1777")?.status !== "ready"; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(store.latestLetter("+1777").facts.sender, "County Tax Office");
});

test("a live call: setup, the caller speaks, the reply streams back over the socket", async () => {
  const app = buildApp({ config: testConfig(), client: fakeClient({ streams: [{ text: ["Hello ", "there."] }] }), logger: false });
  await app.ready();
  const ws = await app.injectWS("/ws");
  const got = [];
  const done = new Promise((resolve) => ws.on("message", (d) => {
    const m = JSON.parse(d);
    got.push(m);
    if (m.last) resolve();
  }));
  ws.send(JSON.stringify({ type: "setup", callSid: "CA9", from: "+1888", customParameters: { caller: "+1888" } }));
  ws.send(JSON.stringify({ type: "prompt", voicePrompt: "Hi" }));
  await done;
  assert.deepEqual(got.map((m) => m.token).join(""), "Hello there.");
  ws.terminate();
  await app.close();
});

test("the public page explains the service, texting opt-out and privacy, with the number", async () => {
  const app = buildApp({ config: testConfig({ twilioNumber: "+18777534934" }), client: fakeClient(), logger: false });
  const res = await app.inject({ method: "GET", url: "/" });
  assert.equal(res.statusCode, 200);
  assert.match(res.headers["content-type"], /text\/html/);
  for (const phrase of ["1-877-753-4934", "reply STOP", "HELP", "never stored", "Message and data rates may apply", "No mobile information will be shared"]) assert.ok(res.body.includes(phrase) || res.body.includes(phrase.replace("No", "no")), phrase);
});

test("privacy and terms pages exist and carry the texting terms", async () => {
  const app = buildApp({ config: testConfig({ twilioNumber: "+18777534934" }), client: fakeClient(), logger: false });
  const privacy = await app.inject({ method: "GET", url: "/privacy" });
  assert.equal(privacy.statusCode, 200);
  assert.match(privacy.body, /will not be shared with any third parties/);
  const terms = await app.inject({ method: "GET", url: "/terms" });
  assert.equal(terms.statusCode, 200);
  for (const phrase of ["1-877-753-4934", "reply STOP", "Message and data rates may apply", "Not advice"]) assert.ok(terms.body.includes(phrase), phrase);
});

test("pages show the support contact and operator when configured, with the carrier no-sharing statement", async () => {
  const app = buildApp({ config: testConfig({ twilioNumber: "+18777534934", supportEmail: "help@example.com", operatorName: "Pat Example" }), client: fakeClient(), logger: false });
  for (const url of ["/", "/privacy", "/terms"]) {
    const res = await app.inject({ method: "GET", url });
    assert.ok(res.body.includes("help@example.com"), `${url} shows the support email`);
    assert.ok(res.body.includes("Pat Example"), `${url} names the operator`);
  }
  const privacy = await app.inject({ method: "GET", url: "/privacy" });
  assert.match(privacy.body, /No mobile information will be shared with third parties or affiliates for marketing or promotional purposes/);
});

test("sample letters: the page shows them and each one is served as an image", async () => {
  const app = buildApp({ config: testConfig(), client: fakeClient(), store: new CallerStore(), logger: false });
  const home = await app.inject({ method: "GET", url: "/" });
  assert.match(home.body, /try a sample/);
  assert.match(home.body, /href="tel:\+15550001111"/, "the number is tap-to-call");
  for (const id of ["water_bill", "scam_notice", "insurance_statement"]) {
    assert.ok(home.body.includes(`/samples/${id}.svg`), id);
    const res = await app.inject({ method: "GET", url: `/samples/${id}.svg` });
    assert.equal(res.statusCode, 200);
    assert.match(res.headers["content-type"], /image\/svg\+xml/);
    assert.match(res.body, /^<svg/);
  }
  assert.equal((await app.inject({ method: "GET", url: "/samples/nope.svg" })).statusCode, 404);
  assert.equal((await app.inject({ method: "GET", url: "/samples/..%2Fpackage.json" })).statusCode, 404);
});

test("a caller waiting on the line hears about their letter as soon as it is read, without speaking first", async () => {
  const facts = sampleFacts({ sender: "County Tax Office" });
  let releasePhoto;
  const photoArrives = new Promise((r) => { releasePhoto = r; });
  const image = await sharp({ create: { width: 600, height: 800, channels: 3, background: "#fff" } }).jpeg().toBuffer();
  const client = fakeClient({
    created: [{ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(facts) }] }],
    streams: [{ text: ["I've read it. ", "It's from County Tax Office."] }],
  });
  const store = new CallerStore();
  const app = buildApp({ config: testConfig(), client, store, getMedia: async () => { await photoArrives; return image; }, logger: false });
  await app.ready();
  await app.inject({ method: "POST", url: "/sms", headers: formHeaders, payload: form({ From: "+1666", NumMedia: "1", MediaUrl0: "https://api.twilio.com/m/2", MediaContentType0: "image/jpeg" }) });
  const voice = await app.inject({ method: "POST", url: "/voice", headers: formHeaders, payload: form({ From: "+1666", CallSid: "CA77" }) });
  assert.match(voice.body, /reading the letter/);
  const ws = await app.injectWS("/ws");
  const got = [];
  const done = new Promise((resolve) => ws.on("message", (d) => { const m = JSON.parse(d); got.push(m); if (m.last) resolve(); }));
  ws.send(JSON.stringify({ type: "setup", callSid: "CA77", from: "+1666", customParameters: { caller: "+1666" } }));
  await new Promise((r) => setTimeout(r, 20));
  releasePhoto();
  await done;
  assert.equal(got.map((m) => m.token).join(""), "I've read it. It's from County Tax Office.");
  assert.match(client.calls.stream[0].messages.at(-1).content, /Line event, not words from the caller/);
  ws.terminate();
  await app.close();
});
