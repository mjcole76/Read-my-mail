// Test stand-ins for the Anthropic client. These only replay scripted replies, so the tests check
// this app's own logic (requests sent, tokens forwarded, tools run); they say nothing about how
// Claude itself answers. Real behaviour is checked against the deployed app with /dev endpoints.
import Anthropic from "@anthropic-ai/sdk";

export class FakeStream {
  constructor(script = {}) {
    this.script = script;
    this.handlers = {};
    this.aborted = false;
  }
  on(event, fn) {
    (this.handlers[event] ||= []).push(fn);
    return this;
  }
  abort() {
    this.aborted = true;
  }
  async finalMessage() {
    if (this.script.error) throw this.script.error;
    for (const piece of this.script.text || []) {
      await new Promise((r) => setTimeout(r, this.script.delayMs ?? 1));
      if (this.aborted) throw new Anthropic.APIUserAbortError();
      (this.handlers.text || []).forEach((f) => f(piece));
    }
    if (this.aborted) throw new Anthropic.APIUserAbortError();
    const text = (this.script.text || []).join("");
    return {
      stop_reason: this.script.stop || (this.script.tools ? "tool_use" : "end_turn"),
      content: [
        ...(text ? [{ type: "text", text }] : []),
        ...(this.script.tools || []).map((t, i) => ({ type: "tool_use", id: `tu_${i}`, name: t.name, input: t.input ?? {} })),
      ],
    };
  }
}

export function fakeClient({ streams = [], created = [] } = {}) {
  const calls = { stream: [], create: [] };
  return {
    calls,
    streams: [],
    beta: {
      messages: {
        stream(params) {
          calls.stream.push(structuredClone(params));
          const s = new FakeStream(streams.shift() || { text: ["Okay."] });
          this._last = s;
          return s;
        },
        async create(params) {
          calls.create.push(params);
          const next = created.shift();
          if (next instanceof Error) throw next;
          return next;
        },
      },
    },
  };
}

export const sampleFacts = (over = {}) => ({
  readable: "full", unreadable_parts: [], photo_advice: "", letter_type: "bill",
  sender: "City Electric", recipient_name: "Sam Lee", date_on_letter: "December 1, 2026",
  summary: "Your electricity bill for November.", amounts: [{ label: "Amount due", amount: "$84.20" }],
  due_dates: [{ label: "Due", date: "December 20, 2026" }], phone_numbers: [{ label: "Billing", number: "800-555-0100" }],
  reference_numbers: [], action_needed: "Pay $84.20 by December 20.", scam_risk: "none", scam_signals: [],
  full_text: "CITY ELECTRIC ... Amount due $84.20 ...", ...over,
});

export const testConfig = (over = {}) => ({
  port: 0, publicBaseUrl: "https://rmm.example.com", model: "claude-opus-5-5", callEffort: "low", readEffort: "high",
  fastMode: false, twilioAccountSid: "AC123", twilioAuthToken: "secret", twilioNumber: "+15550001111",
  validateSignatures: false, smsRepliesEnabled: false, ttsProvider: "", voice: "", letterTtlHours: 24, devToken: "",
  interruptSensitivity: "medium", ignoreBackchannel: true, echoPromptFiltering: true, supportEmail: "", operatorName: "", ...over,
});
