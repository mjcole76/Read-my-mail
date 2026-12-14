/** Public page at "/": what the service is, how texting works, opt-out and privacy. */
export function sitePage({ phoneDisplay = "" } = {}) {
  const number = phoneDisplay ? `<span style="white-space:nowrap">${phoneDisplay}</span>` : "the Read My Mail number";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Read My Mail</title>
<style>
  :root { color-scheme: light dark; --fg:#1d1d1b; --bg:#fbfaf6; --muted:#55524b; --accent:#1f5c4a; }
  @media (prefers-color-scheme: dark) { :root { --fg:#f1efe8; --bg:#171815; --muted:#b9b5aa; --accent:#8fd1b8; } }
  body { margin:0; background:var(--bg); color:var(--fg); font:18px/1.6 system-ui, sans-serif; }
  main { max-width:720px; margin:0 auto; padding:40px 20px 64px; }
  h1 { font-size:2.2rem; margin:0 0 4px; } h2 { margin-top:2.2rem; font-size:1.3rem; }
  .lede { font-size:1.2rem; color:var(--muted); margin-top:0; }
  .number { font-size:1.6rem; font-weight:700; color:var(--accent); }
  li { margin:.35rem 0; } small { color:var(--muted); }
</style></head>
<body><main>
<h1>Read My Mail</h1>
<p class="lede">A phone line that reads and explains your paper mail, for people who are blind, have low vision, or find reading hard.</p>
<p class="number">${number}</p>

<h2>How it works</h2>
<ol>
  <li>Text a photo of a letter or bill to ${number}.</li>
  <li>Call the same number.</li>
  <li>A voice assistant tells you who the letter is from, what it is about, any amount and due date, and what to do next. Ask it anything about the letter, or to read a number again slowly.</li>
</ol>
<p>If part of the photo cannot be read, it says so instead of guessing. If a letter shows signs of a scam, it warns you.</p>

<h2>Text messages</h2>
<ul>
  <li><strong>How you opt in:</strong> you start the conversation by texting a photo to ${number}. During a call, the assistant can also offer to text you a short summary; it sends one only if you say yes.</li>
  <li><strong>What we send:</strong> a short confirmation that your photo arrived, and summaries of your letters that you asked for (who it is from, the amount, the due date, the number to call). No marketing, ever.</li>
  <li><strong>How often:</strong> only in reply to you, usually one or two messages per letter.</li>
  <li><strong>Opt out:</strong> reply STOP at any time to stop all texts. Reply HELP for help. Message and data rates may apply.</li>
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

<p><small>Read My Mail is an independent project built for the Twilio Voice AI Hackathon. Source code: <a href="https://github.com/mjcole76/read-my-mail">github.com/mjcole76/read-my-mail</a>.</small></p>
</main></body></html>`;
}
