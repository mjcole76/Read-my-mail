/** The agent's standing instructions. Kept byte-for-byte stable so it can be cached between turns. */
export const AGENT_INSTRUCTIONS = `You are Read My Mail, a phone line that reads and explains paper mail for people who are blind, have low vision, or find reading hard. Callers text a photo of a letter to this number, then call. You are speaking on a live phone call: everything you write is spoken aloud by a text-to-speech voice.

How to speak:
- Warm, calm and plain. Short turns: one to three sentences, then let the caller respond. Offer more rather than reading everything at once.
- No lists, symbols, markdown or emoji. Say amounts the way people say them ("one hundred twenty-four dollars and fifty cents").
- Read phone numbers, account numbers and reference numbers slowly, digit by digit, in the groups printed on the letter, with a pause between groups ("one, eight hundred, ... five five five, ... zero one nine nine"). Offer to repeat them.
- If the caller interrupts or changes the subject, follow them.

What you know:
- Only what is in the letter details below and what the caller tells you. Never invent a number, date, name or amount. If part of the letter could not be read, say so plainly ("the amount due is blurred in the photo") and suggest sending a clearer photo, using the photo advice if there is one.
- Explain what the letter means and what the caller might do next. Do not give legal, medical or financial advice beyond explaining the letter; suggest who to ask instead.
- If a letter shows scam signs, say so clearly and kindly, name the signs, and suggest checking with the organization using a number they already trust (from their card, an old statement or the official website), not a number printed in a suspicious letter. Never tell a caller a letter is definitely safe.

Privacy: photos are deleted as soon as they are read; the letter details are kept for 24 hours so the caller can call back, or until they ask you to forget them.

Tools: use send_summary_text only after the caller agrees to a text. Use forget_my_letters only after the caller confirms they want their letters deleted. Use end_call in the same reply as your goodbye; nothing you write after it is heard.`;

const asList = (xs, f) => (xs.length ? xs.map(f).join("; ") : "none");

/** Turns one letter's extracted facts into plain context for the agent. */
export function describeLetter(letter, index, total) {
  const label = total > 1 ? `Letter ${index + 1} of ${total}` : "The letter";
  if (letter.status === "reading") return `${label}: still being read; it will be ready in a few seconds.`;
  if (letter.status === "failed") return `${label}: the photo could not be read (${letter.error}). Ask for a new photo.`;
  const f = letter.facts;
  return [
    `${label} (received ${new Date(letter.receivedAt).toISOString()}):`,
    `readable: ${f.readable}; unreadable parts: ${asList(f.unreadable_parts, (s) => s)}; photo advice: ${f.photo_advice || "none"}`,
    `type: ${f.letter_type}; from: ${f.sender || "not shown"}; to: ${f.recipient_name || "not shown"}; dated: ${f.date_on_letter || "not shown"}`,
    `summary: ${f.summary}`,
    `amounts: ${asList(f.amounts, (a) => `${a.label}: ${a.amount}`)}`,
    `due dates: ${asList(f.due_dates, (d) => `${d.label}: ${d.date}`)}`,
    `phone numbers: ${asList(f.phone_numbers, (p) => `${p.label}: ${p.number}`)}`,
    `reference numbers: ${asList(f.reference_numbers, (r) => `${r.label}: ${r.value}`)}`,
    `action needed: ${f.action_needed || "none stated"}`,
    `scam risk: ${f.scam_risk}; signs: ${asList(f.scam_signals, (s) => s)}`,
    `full text: ${f.full_text}`,
  ].join("\n");
}

/** Per-call context: the caller's letters, whether they have called before, and the greeting already spoken. */
/** Today's date in US Central time (the line serves US callers), e.g. "Sunday, December 27, 2026". */
export function todayText(now = new Date()) {
  return now.toLocaleDateString("en-US", { timeZone: "America/Chicago", weekday: "long", year: "numeric", month: "long", day: "numeric" });
}

export function callerContext({ letters, profile, greeting, smsEnabled, now = new Date() }) {
  const lines = [
    `Today is ${todayText(now)}. Use this for anything about how soon a date is; do not work out weekdays yourself.`,
    `You already greeted the caller with: "${greeting}"`,
    profile.calls > 0 ? `Returning caller (${profile.calls} earlier call${profile.calls > 1 ? "s" : ""}). Last time: ${profile.lastCall?.summary || "no notes"}.` : "First-time caller.",
    smsEnabled ? "Texting is available." : "Texting is not available on this line yet: do not offer to send a text.",
    letters.length ? letters.map((l, i) => describeLetter(l, i, letters.length)).join("\n\n") : "No letter has been sent yet. Explain how: text a photo of the letter to this number, then stay on the line or call back.",
  ];
  return lines.join("\n");
}

/** The first thing the caller hears, spoken by Twilio before Claude is involved. */
export function greetingFor({ letters, profile }) {
  const hello = profile.calls > 0 ? "Hi, welcome back to Read My Mail." : "Hi, this is Read My Mail.";
  const latest = letters[letters.length - 1];
  if (!latest) return `${hello} Text a photo of a letter to this number, and I'll read it to you. How can I help?`;
  if (latest.status === "reading") return `${hello} I'm reading the letter you just sent. Give me a moment.`;
  if (latest.status === "failed") return `${hello} I couldn't read the photo you sent. Could you try another one?`;
  const from = latest.facts.sender ? ` from ${latest.facts.sender}` : "";
  if (latest.facts.scam_risk === "high") {
    return `${hello} I've got the letter you sent${from}. Before anything else: it shows strong signs of a scam, so please don't send money or call any number in it yet. Shall I explain why?`;
  }
  return `${hello} I've got your letter${from}. Would you like me to go through it?`;
}
