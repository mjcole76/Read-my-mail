# Read My Mail

**Text a photo of a letter, then call. A voice agent explains your mail.**

A phone line for people who are blind, have low vision, or find reading hard. Text a photo of a
letter or bill to the number, then call it. The agent tells you who it is from, what it is about,
what is owed and by when, and what to do; answers follow-up questions; reads phone and account
numbers back slowly; warns about scam signs; and says plainly when part of the photo can't be read
instead of guessing.

## Try it

- **Call +1 (877) 753-4934 and say "try a sample".** Three made-up letters are built in, so you can hear
  it work without sending anything: a water bill, a "final notice" tax letter that is a scam, and a
  health insurance statement that says "this is not a bill".
- **Or text a photo of a letter to the same number, then call.** You can photograph one of the
  samples on the website off your screen: <https://read-my-mail.onrender.com>
- Things to try: "How much do I owe?", "Read me the phone number again, slowly", "Is this a scam?",
  "Forget my letters". Talk over it at any time; it stops and listens.

Built for the Twilio Voice AI Hackathon (Track 1: The Voice AI Agent) with **Twilio Conversation
Relay** (speech recognition, text to speech, turn-taking and interruptions on a live call),
**Twilio Messaging** (photos in, optional summary texts out) and **Claude** (`claude-opus-5-5`) for
reading the letter and holding the conversation.

## How it works

```
Caller texts a photo ──> POST /sms ──> photo downloaded, read by Claude (structured JSON), photo dropped
Caller calls ─────────> POST /voice ──> TwiML <ConversationRelay>, greeting names the letter
Live call ────────────> wss /ws ─────> each utterance -> Claude (streaming) -> tokens spoken back
```

- **Reading** (`src/letter-reader.js`): the photo is turned upright and scaled, then Claude extracts
  sender, type, amounts, due dates, phone and reference numbers, the action needed, scam signs, the
  full text and anything unreadable, as JSON matching a fixed schema.
- **Talking** (`src/conversation.js`): replies stream token by token for a quick first word. When the
  caller talks over the agent, the reply stops and the history keeps only what was heard. Tools:
  open a sample letter, send a summary text (when texting is enabled), forget my letters, end the call.
  Each call's history is append-only: the system prompt is fixed at the first turn, and a letter that
  arrives mid-call is added as a system message, which keeps the prompt cache warm.
- **Speed**: replies use Claude's fast mode (`CLAUDE_FAST_MODE=true`). On the live line, first words
  arrive about 0.4 to 0.6 seconds after the caller stops talking (about 1.9 seconds without it). If
  fast mode is ever rate limited, the call carries on at standard speed.
- **Sample letters** (`src/samples.js`): each sample is one definition that produces both the printed
  page shown on the website and the facts used on the call, so they never disagree, with dates
  relative to today.
- **Privacy** (`src/store.js`): photos are never stored. The extracted details stay in server memory
  for 24 hours so a caller can call back, or until they ask for them to be deleted.
- **Security** (`src/twilio.js`): every Twilio webhook is checked against its `X-Twilio-Signature`.

## Run it

Requires Node.js 22.

```bash
npm install
cp .env.example .env      # fill in the values
npm test                  # unit tests (no API keys needed)
npm start
```

Point the Twilio number's **Voice** webhook at `POST {PUBLIC_BASE_URL}/voice` and its **Messaging**
webhook at `POST {PUBLIC_BASE_URL}/sms`. Conversation Relay needs an upgraded (non-trial) Twilio account.

### Deploy on Render

`render.yaml` deploys one web service (keep it at one instance: letters live in memory between the
text and the call). New > Blueprint > this repository, then fill in the secret values when asked.

### Test without a phone

Set `DEV_TOKEN` to enable two endpoints that make the real Claude calls:

- `POST /dev/read` with `{"imageBase64": "...", "phone": "+1..."}` returns the extracted facts.
- `POST /dev/call` with `{"phone": "+1...", "say": ["What is this letter?", "When is it due?"]}` plays a
  call as text and returns the transcript with per-reply timings.

Send the token in the `x-dev-token` header.

`eval/run.sh <url>` runs the messy-photo check: eleven realistic bad photos (tilted, dim, a thumb over
the amount, cut off, blurry, tiny, upside down, creased) of two fictional letters, scored so that a wrong
or invented number, or a missed scam, counts as a failure. Latest runs (December 29, all eleven photos read twice, once at standard speed
and once in fast mode): no invented numbers and no missed scams; where a number was hidden, the reader
said so and asked for a new photo. One digit was misread once: the phone number on the low-resolution
photo came back as 1-800-555-9199 instead of 0199 in the standard-speed run (read correctly in fast
mode and in earlier runs). Fast mode read photos in a median of 4.8 seconds against 10.7.

## Environment variables

See `.env.example`. Text replies from a toll-free number need Twilio toll-free verification, so
`SMS_REPLIES_ENABLED` stays `false` until it is approved; the voice line and sample letters work
without it.

## Licence

MIT, see [LICENSE](LICENSE).
