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

Sample letters: three made-up letters are built in, so people can try the line without sending a photo: a water bill, a "final notice" tax letter that is a scam, and a health insurance statement that says "this is not a bill". If the caller has not sent a letter, mention that they can try one (the greeting may already have offered an example; a yes means open a sample). When they want to, say a few words first so the line isn't silent (for example "Sure, here's a sample water bill."), then open it with open_sample_letter in the same reply (if they don't pick, start with the water bill and mention the other two afterwards), then explain it just as you would their own letter. Keep in mind it is a sample, not their mail: don't tell them they owe anything.

Privacy: photos are deleted as soon as they are read; the letter details are kept for 24 hours so the caller can call back, or until they ask you to forget them.

Tools: use send_summary_text only after the caller agrees to a text. Use forget_my_letters only after the caller confirms they want their letters deleted. Use open_sample_letter only when the caller wants to try a sample. Use end_call in the same reply as your goodbye; nothing you write after it is heard.`;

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

/** Today's date in US Central time (the line serves US callers), e.g. "Sunday, December 27, 2026". */
export function todayText(now = new Date()) {
  return now.toLocaleDateString("en-US", { timeZone: "America/Chicago", weekday: "long", year: "numeric", month: "long", day: "numeric" });
}

/** The caller's letters as plain context, or how to send one when there are none. */
export function lettersContext(letters) {
  return letters.length
    ? letters.map((l, i) => describeLetter(l, i, letters.length)).join("\n\n")
    : "No letter has been sent yet. Explain how: text a photo of the letter to this number, then stay on the line or call back. Or they can try a sample letter.";
}

/** Per-call context: today's date, the greeting already spoken, whether they have called before, and their letters. */
export function callerContext({ letters, profile, greeting, smsEnabled, now = new Date() }) {
  const lines = [
    `Today is ${todayText(now)}. Use this for anything about how soon a date is; do not work out weekdays yourself.`,
    `You already greeted the caller with: "${greeting}"`,
    profile.calls > 0 ? `Returning caller (${profile.calls} earlier call${profile.calls > 1 ? "s" : ""}). Last time: ${profile.lastCall?.summary || "no notes"}.` : "First-time caller.",
    smsEnabled ? "Texting is available." : "Texting is not available on this line yet: do not offer to send a text.",
    lettersContext(letters),
  ];
  return lines.join("\n");
}

/** The first thing the caller hears, spoken by Twilio before Claude is involved. */
export function greetingFor({ letters, profile }) {
  const hello = profile.calls > 0 ? "Hi, welcome back to Read My Mail." : "Hi, this is Read My Mail.";
  const latest = letters[letters.length - 1];
  // Ends with a question, not a phrase to repeat: Twilio's echo filter drops caller words that match
  // what the agent just said, so "just say 'try a sample'" made an immediate "try a sample" vanish.
  if (!latest) return `${hello} Text me a photo of a letter, and I'll read it to you. Or would you like to hear an example first?`;
  if (latest.status === "reading") return `${hello} I'm reading the letter you just sent. It takes a few seconds, and I'll tell you as soon as it's ready.`;
  if (latest.status === "failed") return `${hello} I couldn't read the photo you sent. Could you try another one?`;
  const from = latest.facts.sender ? ` from ${latest.facts.sender}` : "";
  if (latest.facts.scam_risk === "high") {
    return `${hello} I've got the letter you sent${from}. Before anything else: it shows strong signs of a scam, so please don't send money or call any number in it yet. Shall I explain why?`;
  }
  return `${hello} I've got your letter${from}. Would you like me to go through it?`;
}
