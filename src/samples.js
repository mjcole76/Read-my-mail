/**
 * Built-in sample letters, for callers (and judges) who want to try the line without texting a photo.
 *
 * Each sample is one definition that produces both the printed page (an SVG shown on the website,
 * which can also be photographed and texted in) and the facts the agent uses on a call, so the two
 * never disagree. Dates are relative to today, so a sample never looks out of date. All names,
 * numbers and addresses are made up (555 numbers, .example domains).
 */

const TZ = "America/Chicago";
const DAY = 86_400_000;
const longDate = (d) => d.toLocaleDateString("en-US", { timeZone: TZ, year: "numeric", month: "long", day: "numeric" });

const RECIPIENT = "Sam Lee";
const ADDRESS = "14 Oak Lane, Riverside, OH 45001";

const DEFINITIONS = {
  water_bill: {
    title: "Water bill",
    blurb: "An ordinary utility bill: amount, due date, late fee and how to pay.",
    build(now) {
      const stated = longDate(new Date(now - 6 * DAY));
      const due = longDate(new Date(now + 12 * DAY));
      const lines = [
        [130, 46, "RIVERSIDE WATER UTILITY", 700],
        [180, 24, "200 Mill Street, Riverside, OH 45000   |   Customer Service 1-800-555-0199"],
        [290, 26, RECIPIENT], [325, 26, ADDRESS],
        [420, 26, `Statement date: ${stated}`], [460, 26, "Account number: 4471-2290-18"],
        [570, 34, "WATER &amp; SEWER BILL", 700],
        [640, 26, "Previous balance: $0.00"],
        [690, 26, "Water usage (3,200 gallons): $38.40"], [740, 26, "Sewer charge: $21.30"], [790, 26, "Service fee: $2.48"],
        [880, 34, "AMOUNT DUE: $62.18", 700], [935, 30, `PAYMENT DUE BY: ${due}`, 700],
        [1040, 24, "A late fee of $5.00 applies to payments received after the due date."],
        [1090, 24, "Pay online at riversidewater.example, by phone at 1-800-555-0199, or mail the stub below."],
        [1250, 22, "------------------------------- detach and return with payment -------------------------------"],
        [1310, 24, `Account 4471-2290-18    Amount due $62.18    Due ${due}`],
      ];
      const facts = {
        readable: "full", unreadable_parts: [], photo_advice: "",
        letter_type: "bill", sender: "Riverside Water Utility", recipient_name: RECIPIENT, date_on_letter: stated,
        summary: "A monthly water and sewer bill for $62.18, with no earlier balance.",
        amounts: [
          { label: "Amount due", amount: "$62.18" }, { label: "Water usage, 3,200 gallons", amount: "$38.40" },
          { label: "Sewer charge", amount: "$21.30" }, { label: "Service fee", amount: "$2.48" },
          { label: "Previous balance", amount: "$0.00" }, { label: "Late fee if paid after the due date", amount: "$5.00" },
        ],
        due_dates: [{ label: "Payment due by", date: due }],
        phone_numbers: [{ label: "Customer service and pay by phone", number: "1-800-555-0199" }],
        reference_numbers: [{ label: "Account number", value: "4471-2290-18" }],
        action_needed: "Pay $62.18 by the due date: online at riversidewater.example, by phone, or by mailing the payment stub.",
        scam_risk: "none", scam_signals: [],
      };
      return { lines, facts };
    },
  },

  scam_notice: {
    title: "\"Final notice\" tax letter",
    blurb: "A scam: threatens arrest and demands payment in gift cards.",
    build(now) {
      const dated = longDate(new Date(now - 1 * DAY));
      const lines = [
        [130, 48, "FINAL NOTICE", 700], [190, 36, "IMMEDIATE ACTION REQUIRED", 700],
        [250, 26, "National Tax Recovery Office"], [295, 24, dated],
        [380, 26, `To: ${RECIPIENT}`],
        [470, 28, "Our records show you owe $1,850.00 in unpaid federal taxes."],
        [530, 28, "A warrant for your ARREST will be issued within 24 HOURS"], [580, 28, "unless payment is received."],
        [680, 28, "To avoid arrest, purchase $1,850.00 in retail GIFT CARDS"], [730, 28, "and call Agent Miller at 1-888-555-0147"],
        [780, 28, "with the card numbers TODAY."],
        [880, 28, "Do NOT contact your bank or a lawyer about this matter."],
        [980, 28, "Case number: NTRO-55821"],
      ];
      const facts = {
        readable: "full", unreadable_parts: [], photo_advice: "",
        letter_type: "government_or_tax", sender: "National Tax Recovery Office", recipient_name: RECIPIENT, date_on_letter: dated,
        summary: "Claims you owe $1,850 in unpaid federal taxes and threatens arrest within 24 hours unless you pay with gift cards.",
        amounts: [{ label: "Claimed unpaid federal taxes", amount: "$1,850.00" }],
        due_dates: [{ label: "Demanded by", date: "within 24 hours (\"TODAY\")" }],
        phone_numbers: [{ label: "\"Agent Miller\"", number: "1-888-555-0147" }],
        reference_numbers: [{ label: "Case number", value: "NTRO-55821" }],
        action_needed: "The letter demands gift cards and a phone call today. Do not do either; check with the real tax agency using a number you already trust.",
        scam_risk: "high",
        scam_signals: [
          "Demands payment in retail gift cards, which real tax agencies never accept",
          "Threatens arrest within 24 hours",
          "Tells you not to contact your bank or a lawyer",
          "Pressure to act today",
          "Vague, official-sounding sender name that is not a real agency",
        ],
      };
      return { lines, facts };
    },
  },

  insurance_statement: {
    title: "Health insurance statement",
    blurb: "A confusing \"this is not a bill\" statement about a doctor's visit.",
    build(now) {
      const dated = longDate(new Date(now - 4 * DAY));
      const visit = longDate(new Date(now - 33 * DAY));
      const lines = [
        [130, 44, "MEADOW HEALTH PLAN", 700], [180, 24, "Member Services 1-877-555-0123  |  meadowhealth.example"],
        [280, 34, "EXPLANATION OF BENEFITS", 700], [330, 30, "THIS IS NOT A BILL", 700],
        [420, 26, `Member: ${RECIPIENT}`], [460, 26, "Member ID: MHP-208-447-31"], [500, 26, `Statement date: ${dated}`],
        [600, 26, "Claim number: 2026-118-04572"], [640, 26, "Provider: Lakeside Family Clinic"], [680, 26, `Date of service: ${visit}`],
        [760, 26, "Office visit - amount billed: $240.00"], [800, 26, "Plan discount: $52.00"], [840, 26, "Plan paid: $120.00"],
        [900, 30, "YOU MAY OWE THE PROVIDER: $68.00", 700],
        [990, 24, "Your share includes a $40.00 copay and $28.00 applied to your deductible."],
        [1040, 24, "Your provider may send you a bill for this amount. Do not pay this statement."],
        [1090, 24, "Questions? Call Member Services at 1-877-555-0123."],
      ];
      const facts = {
        readable: "full", unreadable_parts: [], photo_advice: "",
        letter_type: "insurance", sender: "Meadow Health Plan", recipient_name: RECIPIENT, date_on_letter: dated,
        summary: "An explanation of benefits for an office visit at Lakeside Family Clinic. It is not a bill; the clinic may bill you $68.",
        amounts: [
          { label: "Amount billed by the clinic", amount: "$240.00" }, { label: "Plan discount", amount: "$52.00" },
          { label: "Plan paid", amount: "$120.00" }, { label: "You may owe the provider", amount: "$68.00" },
          { label: "Copay part of what you may owe", amount: "$40.00" }, { label: "Deductible part of what you may owe", amount: "$28.00" },
        ],
        due_dates: [],
        phone_numbers: [{ label: "Member Services", number: "1-877-555-0123" }],
        reference_numbers: [{ label: "Member ID", value: "MHP-208-447-31" }, { label: "Claim number", value: "2026-118-04572" }],
        action_needed: "Nothing to pay now. Keep it; if Lakeside Family Clinic sends a bill, it should be for no more than $68.00.",
        scam_risk: "none", scam_signals: [],
      };
      return { lines, facts };
    },
  },
};

export const SAMPLE_IDS = Object.keys(DEFINITIONS);

const svg = (lines) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1450" width="1200" height="1450"><rect width="100%" height="100%" fill="#fbfaf6"/>${lines
  .map(([y, size, text, weight = 400]) => `<text x="90" y="${y}" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${size}" font-weight="${weight}" fill="#1b1b1b">${text}</text>`)
  .join("")}</svg>`;

const plain = (lines) => lines.map(([, , text]) => text.replace(/&amp;/g, "&")).join("\n");

/** One sample letter for today: { id, title, blurb, svg, facts }, or null for an unknown id. */
export function sampleLetter(id, now = Date.now()) {
  const def = DEFINITIONS[id];
  if (!def) return null;
  const { lines, facts } = def.build(now);
  return { id, title: def.title, blurb: def.blurb, svg: svg(lines), facts: { ...facts, full_text: plain(lines) } };
}

export function allSamples(now = Date.now()) {
  return SAMPLE_IDS.map((id) => sampleLetter(id, now));
}
