/**
 * Settings, all from environment variables. Nothing secret has a default; the app starts without
 * Twilio credentials so it can be developed and tested before the Twilio account is upgraded.
 */
export function loadConfig(env = process.env) {
  const bool = (v, d) => (v === undefined || v === "" ? d : /^(1|true|yes|on)$/i.test(v));
  const publicBaseUrl = (env.PUBLIC_BASE_URL || "").replace(/\/$/, "");
  return {
    port: Number(env.PORT || 8080),
    publicBaseUrl, // e.g. https://read-my-mail.onrender.com (Twilio needs it for signatures and the WebSocket URL)
    model: env.CLAUDE_MODEL || "claude-opus-5-5",
    callModel: env.CALL_MODEL || "", // model for live-call replies; empty = same as CLAUDE_MODEL
    // Optional thinking mode for call replies, e.g. "between_tools" (thinking off) on Claude Sonnet 5.5.
    // Empty = the model's default (Claude Opus 5.5 always thinks; effort controls how much).
    callThinking: env.CALL_THINKING || "",
    // Effort for the live call: low keeps the first spoken word quick. Reading letters uses high.
    callEffort: env.CALL_EFFORT || "low",
    readEffort: env.READ_EFFORT || "high",
    fastMode: bool(env.CLAUDE_FAST_MODE, false), // premium-priced faster output for call replies; off unless chosen
    readFastMode: bool(env.CLAUDE_READ_FAST_MODE, false), // the same for reading photos
    twilioAccountSid: env.TWILIO_ACCOUNT_SID || "",
    twilioAuthToken: env.TWILIO_AUTH_TOKEN || "",
    twilioNumber: env.TWILIO_PHONE_NUMBER || "",
    validateSignatures: bool(env.VALIDATE_TWILIO_SIGNATURE, true),
    // US carriers block texts from unverified numbers (toll-free verification, or A2P 10DLC for local numbers). Off until approved.
    smsRepliesEnabled: bool(env.SMS_REPLIES_ENABLED, false),
    ttsProvider: env.TTS_PROVIDER || "", // empty = Conversation Relay default
    voice: env.TTS_VOICE || "",
    // Conversation Relay barge-in settings. Twilio's defaults (sensitivity "high", no backchannel or
    // echo filtering) let background noise, "uh-huh", or the agent's own voice on a speakerphone
    // stop the reply mid-sentence with nothing to answer.
    interruptSensitivity: env.INTERRUPT_SENSITIVITY || "medium",
    ignoreBackchannel: bool(env.IGNORE_BACKCHANNEL, true),
    echoPromptFiltering: bool(env.ECHO_PROMPT_FILTERING, true),
    letterTtlHours: Number(env.LETTER_TTL_HOURS || 24),
    devToken: env.DEV_TOKEN || "", // enables /dev/* test endpoints when set
    supportEmail: env.SUPPORT_EMAIL || "", // public support contact shown on the website, terms and privacy pages
    operatorName: env.OPERATOR_NAME || "", // who runs the service (shown on the website)
  };
}
