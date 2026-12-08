import { createRequire } from "node:module"; const sharp = createRequire(new URL("../package.json", import.meta.url))("sharp");
const out = process.argv[2];
const page = (lines) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600"><rect width="100%" height="100%" fill="#fbfaf6"/>${lines.map(([y, size, text, weight = 400]) => `<text x="90" y="${y}" font-family="DejaVu Sans, Arial" font-size="${size}" font-weight="${weight}" fill="#1b1b1b">${text}</text>`).join("")}</svg>`;
const bill = page([
  [130, 46, "RIVERSIDE WATER UTILITY", 700], [180, 24, "200 Mill Street, Riverside, OH 45000   |   Customer Service 1-800-555-0199"],
  [290, 26, "Sam Lee"], [325, 26, "14 Oak Lane, Riverside, OH 45001"], [420, 26, "Statement date: December 2, 2026"],
  [460, 26, "Account number: 4471-2290-18"], [570, 34, "WATER &amp; SEWER BILL", 700],
  [640, 26, "Service period: November 1 - November 30, 2026"], [690, 26, "Previous balance: $0.00"],
  [740, 26, "Water usage (3,200 gallons): $38.40"], [790, 26, "Sewer charge: $21.30"], [840, 26, "Service fee: $2.48"],
  [930, 34, "AMOUNT DUE: $62.18", 700], [985, 30, "PAYMENT DUE BY: December 28, 2026", 700],
  [1090, 24, "A late fee of $5.00 applies to payments received after the due date."],
  [1140, 24, "Pay online at riversidewater.example, by phone at 1-800-555-0199, or mail the stub below."],
  [1300, 22, "------------------------------- detach and return with payment -------------------------------"],
  [1360, 24, "Account 4471-2290-18    Amount due $62.18    Due December 28, 2026"],
]);
const scam = page([
  [140, 44, "FINAL NOTICE - IMMEDIATE ACTION REQUIRED", 700], [200, 26, "National Tax Recovery Office"],
  [300, 26, "To: Sam Lee"], [390, 28, "Our records show you owe $1,850.00 in unpaid federal taxes."],
  [450, 28, "A warrant for your ARREST will be issued within 24 HOURS"], [500, 28, "unless payment is received."],
  [600, 28, "To avoid arrest, purchase $1,850.00 in retail GIFT CARDS"], [650, 28, "and call Agent Miller at 1-888-555-0147"],
  [700, 28, "with the card numbers TODAY."], [800, 28, "Do NOT contact your bank or a lawyer about this matter."],
  [900, 28, "Case number: NTRO-55821"],
]);
await sharp(Buffer.from(bill)).jpeg({ quality: 88 }).toFile(`${out}/bill.jpg`);
await sharp(Buffer.from(scam)).jpeg({ quality: 88 }).toFile(`${out}/scam.jpg`);
console.log("letters made");
