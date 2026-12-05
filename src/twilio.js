import twilio from "twilio";

/** Checks that a webhook really came from Twilio (X-Twilio-Signature). */
export function isFromTwilio(config, req) {
  if (!config.validateSignatures) return true;
  if (!config.twilioAuthToken) return false; // refuse rather than trust unsigned requests in production
  const base = config.publicBaseUrl || `${req.headers["x-forwarded-proto"] || req.protocol}://${req.headers.host}`;
  return twilio.validateRequest(config.twilioAuthToken, req.headers["x-twilio-signature"] || "", base + req.url, req.body || {});
}

/** Downloads an MMS attachment. Works whether or not media authentication is turned on. */
export async function fetchMedia(config, url, { maxBytes = 20 * 1024 * 1024 } = {}) {
  const headers = {};
  if (config.twilioAccountSid && config.twilioAuthToken) {
    headers.Authorization = "Basic " + Buffer.from(`${config.twilioAccountSid}:${config.twilioAuthToken}`).toString("base64");
  }
  const res = await fetch(url, { headers, redirect: "follow" });
  if (!res.ok) throw new Error(`media download failed: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > maxBytes) throw new Error("media too large");
  return buf;
}

/** Returns a send-text function, or null when texting is off or not configured. */
export function smsSender(config) {
  if (!config.smsRepliesEnabled || !config.twilioAccountSid || !config.twilioAuthToken || !config.twilioNumber) return null;
  const client = twilio(config.twilioAccountSid, config.twilioAuthToken);
  return async (to, body) => {
    await client.messages.create({ to, from: config.twilioNumber, body });
  };
}

export const xmlEscape = (s) =>
  String(s).replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]);
