import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { AGENT_INSTRUCTIONS, callerContext } from "./prompts.js";
import { FALLBACK_BETA } from "./letter-reader.js";

const SummaryInput = z.object({ message: z.string().min(1).max(600) });
const EmptyInput = z.object({}).strict();

function toolDefs({ smsEnabled }) {
  const tools = [
    {
      name: "forget_my_letters",
      description: "Delete every letter and note kept for this caller. Use only after the caller confirms.",
      strict: true,
      eager_input_streaming: true,
      input_schema: { type: "object", properties: {}, required: [], additionalProperties: false },
    },
    {
      name: "end_call",
      description: "Hang up. Use after you have said goodbye and the caller has nothing else.",
      strict: true,
      eager_input_streaming: true,
      input_schema: { type: "object", properties: {}, required: [], additionalProperties: false },
    },
  ];
  if (smsEnabled) {
    tools.unshift({
      name: "send_summary_text",
      description: "Text the caller a short plain summary: who the letter is from, the amount, the due date and the number to call. Use only after the caller agrees.",
      strict: true,
      eager_input_streaming: true,
      input_schema: {
        type: "object",
        properties: { message: { type: "string", description: "The text message, under 600 characters." } },
        required: ["message"],
        additionalProperties: false,
      },
    });
  }
  return tools;
}

/**
 * One phone call over Twilio Conversation Relay. Twilio does speech recognition and text to speech;
 * this class turns each caller utterance into a streamed Claude reply, sent back token by token.
 *
 * Messages to Twilio go through `send` (a function taking an object). Assistant turns are stored as
 * the text the caller actually heard, so an interruption truncates them to what was spoken.
 */
export class CallSession {
  constructor({ client, config, store, sms, phone, greeting, waitForLetter = async () => {}, send, log = console, events = null, callId = "call", overrides = {} }) {
    Object.assign(this, { client, config, store, sms, phone, greeting, waitForLetter, send, log, events, callId });
    // Model settings for this call: the app's config, optionally overridden (test endpoint only).
    this.model = overrides.model || config.callModel || config.model;
    this.effort = overrides.effort || config.callEffort;
    this.fast = overrides.fastMode ?? config.fastMode;
    this.thinking = overrides.thinking ?? config.callThinking ?? "";
    this.messages = [];
    this.current = null; // { stream, spoken }
    this.ended = false;
    this.topics = new Set();
  }

  #system() {
    const ctx = callerContext({
      letters: this.store.letters(this.phone),
      profile: this.store.profile(this.phone),
      greeting: this.greeting,
      smsEnabled: Boolean(this.config.smsRepliesEnabled && this.sms),
    });
    return [
      { type: "text", text: AGENT_INSTRUCTIONS, cache_control: { type: "ephemeral" } },
      { type: "text", text: ctx, cache_control: { type: "ephemeral" } },
    ];
  }

  #event(type, data) {
    this.events?.add(this.callId, type, data);
  }

  async onPrompt(text) {
    if (this.ended || !text?.trim()) return;
    this.#event("caller said", { text });
    this.abortCurrent("caller spoke again before the reply finished");
    await this.waitForLetter(); // a letter texted moments ago may still be being read
    this.messages.push({ role: "user", content: text });
    await this.#runTurn();
  }

  /** Twilio reports how much of our reply the caller heard before talking over it. */
  onInterrupt(heard, info = {}) {
    const cur = this.current;
    this.#event("interrupted", { heard: heard ?? null, replyInProgress: Boolean(cur), ...info });
    this.abortCurrent("interrupted");
    const last = this.messages[this.messages.length - 1];
    const spoken = typeof heard === "string" ? heard : cur?.spoken ?? "";
    if (last?.role === "assistant" && typeof last.content === "string") {
      last.content = spoken.trim() ? `${spoken.trim()} [interrupted]` : "[interrupted before speaking]";
    } else if (cur && spoken.trim()) {
      this.messages.push({ role: "assistant", content: `${spoken.trim()} [interrupted]` });
    }
  }

  abortCurrent(reason = "stopped") {
    if (this.current) {
      this.#event("reply stopped", { reason, spokenSoFar: this.current.spoken.length });
      this.current.aborted = true;
      this.current.stream?.abort();
      this.current = null;
    }
  }

  async #runTurn() {
    const turn = { stream: null, spoken: "", aborted: false, started: Date.now(), firstTokenMs: null };
    this.current = turn;
    let endAfter = false;
    try {
      for (let step = 0; step < 4; step++) {
        const stream = this.client.beta.messages.stream({
          model: this.model,
          max_tokens: 16000,
          betas: [FALLBACK_BETA],
          fallbacks: "default",
          output_config: { effort: this.effort },
          ...(this.fast ? { speed: "fast" } : {}),
          ...(this.thinking ? { thinking: { type: this.thinking } } : {}),
          system: this.#system(),
          tools: toolDefs({ smsEnabled: Boolean(this.config.smsRepliesEnabled && this.sms) }),
          messages: this.messages,
        }, this.fast ? { maxRetries: 0 } : undefined); // fast mode: on a 429, fall back at once instead of waiting on retries
        turn.stream = stream;
        let stepText = "";
        stream.on("text", (delta) => {
          if (turn.aborted) return;
          if (turn.firstTokenMs === null) {
            turn.firstTokenMs = Date.now() - turn.started;
            this.#event("first words", { ms: turn.firstTokenMs, model: this.model });
          }
          stepText += delta;
          turn.spoken += delta;
          this.send({ type: "text", token: delta, last: false });
        });
        let message;
        try {
          message = await stream.finalMessage();
        } catch (err) {
          // Fast mode has its own rate limit. If it is busy, finish the call at standard speed.
          if (this.fast && !stepText && !turn.aborted && err instanceof Anthropic.RateLimitError) {
            this.fast = false;
            this.#event("fast mode busy", { fallback: "standard speed" });
            step--;
            continue;
          }
          throw err;
        }
        if (turn.aborted) return;
        if (message.stop_reason === "refusal") {
          this.#say(turn, "Sorry, I can't help with that one. Is there anything else in your letter I can explain?");
          break;
        }
        const toolUses = message.content.filter((b) => b.type === "tool_use");
        if (toolUses.length) this.#event("tools", { names: toolUses.map((t) => t.name) });
        if (!toolUses.length || message.stop_reason === "max_tokens") {
          // Keep the turn as the words the caller heard; thinking is not replayed between turns.
          this.messages.push({ role: "assistant", content: stepText || "(no reply)" });
          break;
        }
        // Tool turn: keep the whole assistant message unchanged and answer every tool call.
        this.messages.push({ role: "assistant", content: message.content });
        const results = [];
        for (const t of toolUses) {
          const { content, isError, end } = await this.#runTool(t);
          if (end) endAfter = true;
          results.push({ type: "tool_result", tool_use_id: t.id, content, ...(isError ? { is_error: true } : {}) });
        }
        this.messages.push({ role: "user", content: results });
        if (endAfter) break; // the goodbye was already spoken; anything generated now would be talking to no one
      }
    } catch (err) {
      if (turn.aborted || err instanceof Anthropic.APIUserAbortError) return;
      this.log.error?.("call turn failed", err?.status ?? "", err?.message);
      this.#event("error", { status: err?.status ?? null, message: String(err?.message || err).slice(0, 300) });
      this.#say(turn, "Sorry, I lost my train of thought for a second. Could you say that again?");
    } finally {
      if (this.current === turn) this.current = null;
    }
    if (turn.aborted) return;
    this.#event("reply done", { ms: Date.now() - turn.started, firstWordsMs: turn.firstTokenMs, text: turn.spoken });
    this.send({ type: "text", token: "", last: true });
    if (endAfter) this.end("caller finished");
  }

  #say(turn, text) {
    turn.spoken += text;
    this.send({ type: "text", token: text, last: false });
    this.messages.push({ role: "assistant", content: text });
  }

  async #runTool(t) {
    try {
      if (t.name === "send_summary_text") {
        const p = SummaryInput.safeParse(t.input);
        if (!p.success) return { content: "INVALID_INPUT: message must be 1-600 characters", isError: true };
        if (!this.sms) return { content: "Texting is not available on this line.", isError: true };
        await this.sms(this.phone, `Read My Mail: ${p.data.message} Reply STOP to opt out.`);
        this.topics.add("sent a summary text");
        return { content: "Text sent." };
      }
      if (t.name === "forget_my_letters") {
        if (!EmptyInput.safeParse(t.input ?? {}).success) return { content: "INVALID_INPUT", isError: true };
        this.store.forget(this.phone);
        this.forgotten = true;
        return { content: "All letters and notes for this caller were deleted." };
      }
      if (t.name === "end_call") return { content: "Call will end after this reply.", end: true };
      return { content: `Unknown tool ${t.name}`, isError: true };
    } catch (err) {
      return { content: `The tool failed: ${err?.message ?? err}`, isError: true };
    }
  }

  /** Ends the call (Twilio hangs up) and leaves a short note for next time. */
  end(reason) {
    if (this.ended) return;
    this.ended = true;
    this.#event("hung up", { reason });
    this.abortCurrent("call ended");
    this.send({ type: "end", handoffData: JSON.stringify({ reason }) });
    this.close();
  }

  /** Called when the call's socket closes, however the call ended. */
  close() {
    this.abortCurrent();
    if (this.closed) return;
    this.closed = true;
    if (this.forgotten) return;
    const letter = this.store.latestLetter(this.phone);
    const about = letter?.facts ? `talked about the letter from ${letter.facts.sender || "an unknown sender"}` : "no letter discussed";
    this.store.recordCall(this.phone, [about, ...this.topics].join("; "));
  }
}
