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
    // Effort for the live call: low keeps the first spoken word quick. Reading letters uses high.
    callEffort: env.CALL_EFFORT || "low",
    readEffort: env.READ_EFFORT || "high",
    fastMode: bool(env.CLAUDE_FAST_MODE, false), // premium-priced faster output; off unless chosen
    twilioAccountSid: env.TWILIO_ACCOUNT_SID || "",
    twilioAuthToken: env.TWILIO_AUTH_TOKEN || "",
    twilioNumber: env.TWILIO_PHONE_NUMBER || "",
    validateSignatures: bool(env.VALIDATE_TWILIO_SIGNATURE, true),
    // US carriers block texts from unregistered numbers (A2P 10DLC). Off until registration is approved.
    smsRepliesEnabled: bool(env.SMS_REPLIES_ENABLED, false),
    ttsProvider: env.TTS_PROVIDER || "", // empty = Conversation Relay default
    voice: env.TTS_VOICE || "",
    letterTtlHours: Number(env.LETTER_TTL_HOURS || 24),
    devToken: env.DEV_TOKEN || "", // enables /dev/* test endpoints when set
  };
}
