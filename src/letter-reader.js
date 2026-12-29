import Anthropic from "@anthropic-ai/sdk";
import sharp from "sharp";

export const FALLBACK_BETA = "server-side-fallback-2026-07-01";

const pairs = (key, valueKey) => ({
  type: "array",
  items: {
    type: "object",
    properties: { [key]: { type: "string" }, [valueKey]: { type: "string" } },
    required: [key, valueKey],
    additionalProperties: false,
  },
});

/** What Claude extracts from one photo. Empty strings and empty lists mean "not on the page". */
export const LETTER_SCHEMA = {
  type: "object",
  properties: {
    readable: { type: "string", enum: ["full", "partial", "unreadable"] },
    unreadable_parts: { type: "array", items: { type: "string" } },
    photo_advice: { type: "string" },
    letter_type: {
      type: "string",
      enum: ["bill", "bank_or_card_statement", "government_or_tax", "medical", "insurance", "legal_or_court",
        "debt_collection", "advertising", "personal", "other"],
    },
    sender: { type: "string" },
    recipient_name: { type: "string" },
    date_on_letter: { type: "string" },
    summary: { type: "string" },
    amounts: pairs("label", "amount"),
    due_dates: pairs("label", "date"),
    phone_numbers: pairs("label", "number"),
    reference_numbers: pairs("label", "value"),
    action_needed: { type: "string" },
    scam_risk: { type: "string", enum: ["none", "low", "medium", "high"] },
    scam_signals: { type: "array", items: { type: "string" } },
    full_text: { type: "string" },
  },
  required: ["readable", "unreadable_parts", "photo_advice", "letter_type", "sender", "recipient_name",
    "date_on_letter", "summary", "amounts", "due_dates", "phone_numbers", "reference_numbers",
    "action_needed", "scam_risk", "scam_signals", "full_text"],
  additionalProperties: false,
};

const READER_PROMPT = `This is a photo of a piece of paper mail, sent in by someone who is blind, has low vision, or finds reading hard. They will call a phone line and have the letter explained out loud from what you extract, so accuracy matters more than anything else.

Read only what is printed. Never guess or fill in a number, name, amount or date you cannot see clearly: leave the field empty and name the part in unreadable_parts (for example "the amount due is blurred", "the bottom of the page is cut off"). If anything is unreadable, put one short, practical tip in photo_advice for a retake (more light, hold the phone directly above, fit the whole page in). Set readable to "partial" or "unreadable" accordingly.

sender: only the name of the organization or person as printed (for example "Riverside Water Utility"), with no comment; any doubt about who really sent it belongs in scam_signals.
summary: two or three plain sentences a stranger would understand: who it is from, what it is about, what it asks for.
action_needed: what the reader should do and by when, in plain words, or an empty string if nothing.
scam_risk and scam_signals: judge only from the page (pressure to act immediately, threats of arrest or shut-off, payment by gift card, wire or crypto, a sender that does not match its contact details, requests for passwords or full account numbers, prizes you must pay to claim). An ordinary bill is "none" or "low". Never call a letter safe beyond what the page shows.
full_text: the readable text in reading order, with "[unreadable]" where text cannot be read.`;

/**
 * Prepares a phone photo for Claude: upright from EXIF, at most 1568 px on the long side (larger
 * images are scaled down by the API anyway), JPEG. Smaller images mean faster, cheaper requests.
 */
export async function prepareImage(bytes) {
  const out = await sharp(bytes, { limitInputPixels: 50_000_000 })
    .rotate()
    .resize({ width: 1568, height: 1568, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer();
  return { data: out.toString("base64"), mediaType: "image/jpeg" };
}

export class LetterReadError extends Error {}

/** Fast mode has its own rate limit; if it is busy, read the letter at standard speed instead. */
async function createWithFastFallback(client, fast, params) {
  if (!fast) return client.beta.messages.create(params);
  try {
    return await client.beta.messages.create(params, { maxRetries: 0 });
  } catch (err) {
    if (!(err instanceof Anthropic.RateLimitError)) throw err;
    const { speed, ...standard } = params;
    return client.beta.messages.create(standard);
  }
}

/** Reads one letter photo and returns the extracted facts (LETTER_SCHEMA). */
export async function readLetter(client, imageBytes, { model, effort = "high", fast = false } = {}) {
  const image = await prepareImage(imageBytes);
  const response = await createWithFastFallback(client, fast, {
    model,
    max_tokens: 16000,
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    output_config: { effort, format: { type: "json_schema", schema: LETTER_SCHEMA } },
    ...(fast ? { speed: "fast" } : {}),
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.data } },
          { type: "text", text: READER_PROMPT },
        ],
      },
    ],
  });
  if (response.stop_reason === "refusal") throw new LetterReadError("The letter could not be read (declined).");
  if (response.stop_reason === "max_tokens") throw new LetterReadError("The letter was too long to read in one go.");
  const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  try {
    return JSON.parse(text);
  } catch {
    throw new LetterReadError("The reading came back in an unexpected format.");
  }
}
