import Fastify from "fastify";
import fastifyWs from "@fastify/websocket";
import fastifyFormBody from "@fastify/formbody";
import Anthropic from "@anthropic-ai/sdk";
import { loadConfig } from "./config.js";
import { CallerStore } from "./store.js";
import { readLetter } from "./letter-reader.js";
import { CallSession } from "./conversation.js";
import { greetingFor } from "./prompts.js";
import { isFromTwilio, fetchMedia, smsSender, xmlEscape } from "./twilio.js";
import { sitePage, privacyPage, termsPage } from "./site.js";
import { sampleLetter } from "./samples.js";
import { EventLog } from "./events.js";

const twiml = (inner = "") => `<?xml version="1.0" encoding="UTF-8"?><Response>${inner}</Response>`;

export function buildApp({
  config = loadConfig(),
  client = new Anthropic(),
  store = new CallerStore({ ttlHours: config.letterTtlHours }),
  sms = smsSender(config),
  getMedia = (url) => fetchMedia(config, url),
  logger = true,
  events = new EventLog(),
} = {}) {
  const app = Fastify({ logger, bodyLimit: 15 * 1024 * 1024 });
  app.register(fastifyFormBody);
  app.register(fastifyWs);

  const pending = new Map(); // phone -> promise of the letter being read
  const greetings = new Map(); // callSid -> greeting already spoken
  const liveCalls = new Map(); // phone -> Set of CallSessions on the line now

  /** Lets callers on the line know as soon as their letter is ready, instead of waiting for them to speak. */
  const announceLetter = (phone) => {
    for (const s of liveCalls.get(phone) || []) s.onLetterReady().catch((err) => app.log.warn({ err: err?.message }, "announce failed"));
  };

  /** Reads a texted photo in the background; the caller can phone in while it runs. */
  function startReading(phone, mediaUrl) {
    const id = store.startLetter(phone);
    const job = (async () => {
      try {
        const bytes = await getMedia(mediaUrl);
        const facts = await readLetter(client, bytes, { model: config.model, effort: config.readEffort, fast: config.readFastMode });
        store.finishLetter(phone, id, { facts });
        events.add("sms", "letter read", { caller: EventLog.mask(phone), readable: facts.readable, scamRisk: facts.scam_risk });
        return facts;
      } catch (err) {
        app.log.warn({ err: err?.message }, "letter read failed");
        events.add("sms", "letter read failed", { caller: EventLog.mask(phone), message: String(err?.message || err).slice(0, 200) });
        store.finishLetter(phone, id, { error: "the photo could not be read" });
        return null;
      } finally {
        if (pending.get(phone) === job) pending.delete(phone);
        announceLetter(phone);
      }
    })();
    pending.set(phone, job);
    return job;
  }

  const waitFor = (phone, ms = 20000) => {
    const job = pending.get(phone);
    return job ? Promise.race([job, new Promise((r) => setTimeout(r, ms))]) : Promise.resolve();
  };

  const wsUrl = (req) => {
    const host = config.publicBaseUrl ? new URL(config.publicBaseUrl).host : req.headers.host;
    return `wss://${host}/ws`;
  };

  app.get("/health", async () => ({ ok: true }));

  const phoneDisplay = config.twilioNumber.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "1-$1-$2-$3");
  const pageInfo = { phoneDisplay, phoneE164: config.twilioNumber, supportEmail: config.supportEmail, operatorName: config.operatorName };
  app.get("/", async (req, reply) => reply.type("text/html; charset=utf-8").send(sitePage(pageInfo)));
  app.get("/samples/:file", async (req, reply) => {
    const m = /^([a-z_]+)\.svg$/.exec(req.params.file);
    const s = m && sampleLetter(m[1]);
    if (!s) return reply.code(404).send({ error: "not found" });
    return reply.type("image/svg+xml").header("cache-control", "public, max-age=3600").send(s.svg);
  });
  app.get("/privacy", async (req, reply) => reply.type("text/html; charset=utf-8").send(privacyPage(pageInfo)));
  app.get("/terms", async (req, reply) => reply.type("text/html; charset=utf-8").send(termsPage(pageInfo)));

  // Incoming call: greet the caller and hand the call to Conversation Relay.
  const started = Date.now();
  app.post("/voice", async (req, reply) => {
    const signed = isFromTwilio(config, req);
    events.add(req.body?.CallSid || "unknown", "call webhook", {
      signatureOk: signed, serverUpForSeconds: Math.round((Date.now() - started) / 1000),
    });
    if (!signed) return reply.code(403).send("forbidden");
    const phone = req.body?.From || "unknown";
    const greeting = greetingFor({ letters: store.letters(phone), profile: store.profile(phone) });
    if (req.body?.CallSid) greetings.set(req.body.CallSid, greeting);
    const attrs = [
      `url="${xmlEscape(wsUrl(req))}"`,
      `welcomeGreeting="${xmlEscape(greeting)}"`,
      config.ttsProvider ? `ttsProvider="${xmlEscape(config.ttsProvider)}"` : "",
      config.voice ? `voice="${xmlEscape(config.voice)}"` : "",
      config.interruptSensitivity ? `interruptSensitivity="${xmlEscape(config.interruptSensitivity)}"` : "",
      `ignoreBackchannel="${config.ignoreBackchannel ? "true" : "false"}"`,
      `echoPromptFiltering="${config.echoPromptFiltering ? "true" : "false"}"`,
    ].filter(Boolean).join(" ");
    reply.type("text/xml").send(
      twiml(`<Connect><ConversationRelay ${attrs}><Parameter name="caller" value="${xmlEscape(phone)}"/></ConversationRelay></Connect>`),
    );
  });

  // Incoming text: a photo of a letter, or a plain message.
  app.post("/sms", async (req, reply) => {
    const signedSms = isFromTwilio(config, req);
    events.add(req.body?.MessageSid || "sms", "text received", { signatureOk: signedSms, photos: Number(req.body?.NumMedia || 0) });
    if (!signedSms) return reply.code(403).send("forbidden");
    const phone = req.body?.From || "unknown";
    const n = Number(req.body?.NumMedia || 0);
    const images = [];
    for (let i = 0; i < n; i++) {
      if (String(req.body[`MediaContentType${i}`] || "").startsWith("image/")) images.push(req.body[`MediaUrl${i}`]);
    }
    let answer;
    if (images.length) {
      for (const url of images) startReading(phone, url);
      answer = images.length > 1
        ? `Read My Mail: Got ${images.length} photos. I'm reading them now. Call this number in a minute and I'll go through them with you. Reply STOP to opt out.`
        : "Read My Mail: Got your letter. I'm reading it now. Call this number in a minute and I'll go through it with you. Msg frequency varies. Msg & data rates may apply. Reply HELP for help, STOP to opt out.";
    } else if (/\b(forget|delete)\b/i.test(req.body?.Body || "")) {
      store.forget(phone);
      answer = "Read My Mail: Done. I've deleted your letters and notes.";
    } else {
      answer = "Read My Mail: Text a photo of a letter to this number, then call it, and I'll explain the letter. Reply STOP to opt out.";
    }
    reply.type("text/xml").send(twiml(config.smsRepliesEnabled ? `<Message>${xmlEscape(answer)}</Message>` : ""));
  });

  // Conversation Relay: Twilio sends what the caller says as text; we stream the reply back.
  app.register(async (scope) => {
    scope.get("/ws", { websocket: true }, (socket) => {
      let session = null;
      let callId = "unknown";
      const send = (obj) => {
        if (socket.readyState === 1) socket.send(JSON.stringify(obj));
      };
      socket.on("message", async (raw) => {
        let msg;
        try {
          msg = JSON.parse(raw);
        } catch {
          return;
        }
        if (msg.type === "setup") {
          const phone = msg.customParameters?.caller || msg.from || "unknown";
          callId = msg.callSid || `call-${Date.now()}`;
          events.add(callId, "call started", { caller: EventLog.mask(phone), letters: store.letters(phone).map((l) => l.status) });
          const greeting = greetings.get(msg.callSid) ||
            greetingFor({ letters: store.letters(phone), profile: store.profile(phone) });
          greetings.delete(msg.callSid);
          session = new CallSession({
            client, config, store, sms, phone, greeting, send, log: app.log, events, callId,
            waitForLetter: () => waitFor(phone),
          });
          if (!liveCalls.has(phone)) liveCalls.set(phone, new Set());
          liveCalls.get(phone).add(session);
          const live = session;
          socket.once("close", () => {
            liveCalls.get(phone)?.delete(live);
            if (!liveCalls.get(phone)?.size) liveCalls.delete(phone);
          });
          // The greeting promised "I'm reading your letter", but it finished before the socket opened.
          if (/reading the letter/.test(greeting) && !store.letters(phone).some((l) => l.status === "reading")) {
            session.onLetterReady().catch((err) => app.log.warn({ err: err?.message }, "announce failed"));
          }
        } else if (msg.type === "prompt" && session) {
          await session.onPrompt(msg.voicePrompt);
        } else if (msg.type === "interrupt" && session) {
          const { type, utteranceUntilInterrupt, ...info } = msg;
          session.onInterrupt(utteranceUntilInterrupt, info);
        } else if (msg.type === "error") {
          events.add(callId, "relay error", { description: msg.description ?? null });
          app.log.warn({ description: msg.description }, "conversation relay error");
        } else if (msg.type !== "prompt") {
          events.add(callId, "relay message", { messageType: msg.type });
        }
      });
      socket.on("error", (err) => events.add(callId, "socket error", { message: String(err?.message || err).slice(0, 200) }));
      socket.on("close", (code, reason) => {
        events.add(callId, "socket closed", { code, reason: String(reason || "").slice(0, 200) });
        session?.close();
      });
    });
  });

  // Test endpoints for the deployed app, off unless DEV_TOKEN is set. They exercise the real
  // Claude calls without a phone: read a photo, or play a call as text.
  if (config.devToken) {
    const authorized = (req) => req.headers["x-dev-token"] === config.devToken;
    app.post("/dev/read", async (req, reply) => {
      if (!authorized(req)) return reply.code(403).send("forbidden");
      const phone = req.body?.phone || "+10000000000";
      const id = store.startLetter(phone);
      try {
        const fast = typeof req.body?.fastMode === "boolean" ? req.body.fastMode : config.readFastMode;
        const started = Date.now();
        const facts = await readLetter(client, Buffer.from(req.body.imageBase64, "base64"), { model: config.model, effort: config.readEffort, fast });
        store.finishLetter(phone, id, { facts });
        return { facts, ms: Date.now() - started, fast };
      } catch (err) {
        store.finishLetter(phone, id, { error: err.message });
        return reply.code(422).send({ error: err.message });
      }
    });
    app.get("/dev/events", async (req, reply) => {
      if (!authorized(req)) return reply.code(403).send("forbidden");
      return { events: events.list({ call: req.query?.call }) };
    });
    app.post("/dev/call", async (req, reply) => {
      if (!authorized(req)) return reply.code(403).send("forbidden");
      const phone = req.body?.phone || "+10000000000";
      const greeting = greetingFor({ letters: store.letters(phone), profile: store.profile(phone) });
      const transcript = [{ agent: greeting }];
      let buf = "";
      let first = null;
      let started = 0;
      const o = req.body?.overrides || {};
      const overrides = {
        ...(typeof o.model === "string" ? { model: o.model } : {}),
        ...(typeof o.effort === "string" ? { effort: o.effort } : {}),
        ...(typeof o.fastMode === "boolean" ? { fastMode: o.fastMode } : {}),
        ...(typeof o.thinking === "string" ? { thinking: o.thinking } : {}),
      };
      const session = new CallSession({
        client, config, store, sms: null, phone, greeting, log: app.log, overrides, events, callId: `dev-${Date.now().toString(36)}`,
        send: (m) => {
          if (m.type === "text" && m.token && first === null) first = Date.now() - started;
          if (m.type === "text") buf += m.token;
          if (m.type === "end") transcript.push({ event: "hung up" });
        },
      });
      for (const line of req.body?.say || []) {
        transcript.push({ caller: line });
        started = Date.now();
        first = null;
        await session.onPrompt(line);
        transcript.push({ agent: buf, ms: Date.now() - started, firstWordsMs: first });
        buf = "";
        if (session.ended) break;
      }
      session.close();
      return { transcript };
    });
  }

  return app;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const config = loadConfig();
  const app = buildApp({ config });
  app.listen({ port: config.port, host: "0.0.0.0" }).catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
}
