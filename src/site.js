/** Public pages: "/" (how it works), "/privacy" and "/terms". */
import { allSamples } from "./samples.js";
const STYLE = `<style>
  :root { color-scheme: light dark; --fg:#1d1d1b; --bg:#fbfaf6; --muted:#55524b; --accent:#1f5c4a; }
  @media (prefers-color-scheme: dark) { :root { --fg:#f1efe8; --bg:#171815; --muted:#b9b5aa; --accent:#8fd1b8; } }
  body { margin:0; background:var(--bg); color:var(--fg); font:18px/1.6 system-ui, sans-serif; }
  main { max-width:720px; margin:0 auto; padding:40px 20px 64px; }
  h1 { font-size:2.2rem; margin:0 0 4px; } h2 { margin-top:2.2rem; font-size:1.3rem; }
  .lede { font-size:1.2rem; color:var(--muted); margin-top:0; }
  .number { font-size:1.6rem; font-weight:700; color:var(--accent); }
  li { margin:.35rem 0; } small { color:var(--muted); }
  .samples { display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:16px; margin:16px 0; }
  .samples figure { margin:0; } .samples img { width:100%; height:auto; border:1px solid #d8d4c8; border-radius:6px; background:#fbfaf6; }
  .samples figcaption { font-size:.95rem; } .samples figcaption span { color:var(--muted); }
</style>`;

function layout(title, body) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${STYLE}</head>
<body><main>
${body}
<p><small><a href="/">Read My Mail</a> · <a href="/privacy">Privacy policy</a> · <a href="/terms">Terms and conditions</a> · Source code: <a href="https://github.com/mjcole76/read-my-mail">github.com/mjcole76/read-my-mail</a></small></p>
</main></body></html>`;
}

const nowrap = (n) => (n ? `<span style="white-space:nowrap">${n}</span>` : "the Read My Mail number");
const esc = (v) => String(v).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]);
function contactLine({ supportEmail = "", phoneDisplay = "" } = {}) {
  const parts = [];
  if (supportEmail) parts.push(`email <a href="mailto:${esc(supportEmail)}">${esc(supportEmail)}</a>`);
  if (phoneDisplay) parts.push(`text HELP to ${nowrap(phoneDisplay)}`);
  parts.push(`open an issue at <a href="https://github.com/mjcole76/read-my-mail/issues">github.com/mjcole76/read-my-mail/issues</a>`);
  return parts.join(", or ");
}

export function sitePage({ phoneDisplay = "", phoneE164 = "", supportEmail = "", operatorName = "" } = {}) {
  const number = nowrap(phoneDisplay);
  const callLink = /^\+\d{8,15}$/.test(phoneE164) && phoneDisplay ? `<a href="tel:${phoneE164}" style="color:inherit">${number}</a>` : number;
  return layout("Read My Mail", `<h1>Read My Mail</h1>
<p class="lede">A phone line that reads and explains your paper mail, for people who are blind, have low vision, or find reading hard.</p>
<p class="number">${callLink}</p>

<h2>How it works</h2>
<ol>
  <li>Text a photo of a letter or bill to ${number}.</li>
  <li>Call the same number.</li>
  <li>A voice assistant tells you who the letter is from, what it is about, any amount and due date, and what to do next. Ask it anything about the letter, or to read a number again slowly.</li>
</ol>
<p>If part of the photo cannot be read, it says so instead of guessing. If a letter shows signs of a scam, it warns you.</p>

<h2>Try it without a letter</h2>
<p>Call ${number} and say <strong>"try a sample"</strong>. Three made-up letters are built in:</p>
<div class="samples">
${allSamples()
  .map((s) => `  <figure><a href="/samples/${s.id}.svg"><img src="/samples/${s.id}.svg" alt="Sample letter: ${esc(s.title)}" loading="lazy"></a><figcaption><strong>${esc(s.title)}</strong><br><span>${esc(s.blurb)}</span></figcaption></figure>`)
  .join("\n")}
</div>
<p>To try the photo route too, open one of these on a screen, take a photo of it with your phone, and text the photo to ${number}. Then call.</p>

<h2>Text messages</h2>
<ul>
  <li><strong>How you opt in:</strong> you start the conversation by texting a photo to ${number}. During a call, the assistant can also offer to text you a short summary; it sends one only if you say yes.</li>
  <li><strong>What we send:</strong> a short confirmation that your photo arrived, and summaries of your letters that you asked for (who it is from, the amount, the due date, the number to call). No marketing, ever.</li>
  <li><strong>How often:</strong> only in reply to you, usually one or two messages per letter.</li>
  <li><strong>Opt out:</strong> reply STOP at any time to stop all texts. Reply HELP for help. Message and data rates may apply.</li>
  <li><strong>Your number stays private:</strong> no mobile information will be shared with third parties or affiliates for marketing or promotional purposes. See the <a href="/privacy">privacy policy</a> and <a href="/terms">terms</a>.</li>
</ul>

<h2>Privacy</h2>
<ul>
  <li>Photos are never stored. Each photo is read once and then discarded.</li>
  <li>The details read from a letter are kept for up to 24 hours so you can call back, then deleted. Say "forget my letters" on a call, or text DELETE, to remove them right away.</li>
  <li>Your phone number and letters are never sold or shared for marketing.</li>
  <li>Letters are read by Anthropic's Claude AI model; calls and texts are handled by Twilio.</li>
</ul>

<h2>Important</h2>
<p>Read My Mail explains what a letter says. It does not give legal, medical or financial advice. Always check anything important with the sender using a phone number you already trust.</p>

<h2>About</h2>
<p>Read My Mail is a live service${operatorName ? ` run by ${esc(operatorName)} as a sole proprietor` : ""}, built for the Twilio Voice AI Hackathon. It is free to use.</p>
<p>Support: ${contactLine({ supportEmail, phoneDisplay })}.</p>
`);
}

export function privacyPage({ phoneDisplay = "", supportEmail = "", operatorName = "" } = {}) {
  return layout("Privacy policy · Read My Mail", `<h1>Privacy policy</h1>
<p class="lede">Read My Mail reads your letters so it can explain them to you. It keeps as little as possible, for as short a time as possible.</p>
<h2>What we receive</h2>
<ul>
  <li>The photos you text to the Read My Mail number, and your phone number.</li>
  <li>What you say on calls, as text produced by Twilio's speech recognition, while the call is in progress.</li>
</ul>
<h2>What we keep, and for how long</h2>
<ul>
  <li><strong>Photos are never stored.</strong> Each photo is read once and discarded.</li>
  <li>The details read from a letter (sender, amounts, dates, numbers, text) and a one-line note about your last call are kept in server memory for up to 24 hours so you can call back, then deleted.</li>
  <li>Say "forget my letters" on a call, or text DELETE, to remove them immediately.</li>
  <li>Calls are not recorded by Read My Mail. For troubleshooting, a short text log of recent calls (what was said, and how long replies took, with phone numbers shortened to the last four digits) is kept in server memory for up to 24 hours, then discarded.</li>
</ul>
<h2>Who processes your information</h2>
<ul>
  <li><strong>Twilio</strong> carries the calls and text messages.</li>
  <li><strong>Anthropic</strong> (the Claude AI model) reads the photos and produces the spoken replies.</li>
  <li><strong>Render</strong> hosts the Read My Mail server.</li>
</ul>
<p>We do not sell, rent or share your phone number or your letters with anyone for marketing.</p>
<p><strong>No mobile information will be shared with third parties or affiliates for marketing or promotional purposes.</strong> All the above categories exclude text messaging originator opt-in data and consent; this information will not be shared with any third parties.</p>
<h2>Text messages</h2>
<p>We only text you in reply to messages you send, or when you ask for a summary on a call. Reply STOP to opt out at any time, or HELP for help. Message and data rates may apply.</p>
<h2>Contact</h2>
<p>Read My Mail${operatorName ? ` is operated by ${esc(operatorName)}` : ""}. Questions or deletion requests: ${contactLine({ supportEmail, phoneDisplay })}. You can also text DELETE to remove your letters.</p>
<p><small>Last updated December 21, 2026.</small></p>`);
}

export function termsPage({ phoneDisplay = "", supportEmail = "", operatorName = "" } = {}) {
  const number = nowrap(phoneDisplay);
  return layout("Terms and conditions · Read My Mail", `<h1>Terms and conditions</h1>
<p class="lede">By texting or calling ${number} you agree to these terms.</p>
<h2>The service</h2>
<p>Read My Mail reads photos of paper mail that you send and explains them on a phone call. It is a free, independent project, provided as is, without guarantees of accuracy or availability.</p>
<h2>Not advice</h2>
<p>Read My Mail explains what a letter says. It does not give legal, medical, tax or financial advice. Readings can be wrong, especially from unclear photos. Before acting on anything important, check it with the sender using a phone number you already trust.</p>
<h2>Text messaging terms</h2>
<ul>
  <li><strong>Program:</strong> Read My Mail replies about letters you send.</li>
  <li><strong>Opt in:</strong> by texting a photo or message to ${number}, or by saying yes to a summary text during a call.</li>
  <li><strong>Frequency:</strong> varies; only in reply to you, usually one or two messages per letter.</li>
  <li><strong>Cost:</strong> Message and data rates may apply.</li>
  <li><strong>Opt out:</strong> reply STOP at any time. You will receive one confirmation and no further messages.</li>
  <li><strong>Help:</strong> reply HELP, or contact support: ${contactLine({ supportEmail, phoneDisplay })}.</li>
  <li>Carriers are not liable for delayed or undelivered messages.</li>
</ul>
<h2>Acceptable use</h2>
<p>Send only your own mail or mail you are allowed to share. Do not use the service for anything unlawful.</p>
<h2>Privacy</h2>
<p>See the <a href="/privacy">privacy policy</a>. No mobile information will be shared with third parties or affiliates for marketing or promotional purposes.</p>
<h2>Contact</h2>
<p>Read My Mail${operatorName ? ` is operated by ${esc(operatorName)}` : ""}. ${contactLine({ supportEmail, phoneDisplay })}.</p>
<p><small>Last updated December 21, 2026.</small></p>`);
}
