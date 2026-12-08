# Read My Mail

**Text a photo of a letter, then call. A voice agent explains your mail.**

A phone line for people who are blind, have low vision, or find reading hard. Text a photo of a
letter or bill to the number, then call it. The agent tells you who it is from, what it is about,
what is owed and by when, and what to do; answers follow-up questions; reads phone and account
numbers back slowly; warns about scam signs; and says plainly when part of the photo can't be read
instead of guessing.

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
  send a summary text (when texting is enabled), forget my letters, end the call.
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
or invented number, or a missed scam, counts as a failure.

## Environment variables

See `.env.example`. US text replies require A2P 10DLC registration, so `SMS_REPLIES_ENABLED` stays
`false` until it is approved; the voice line works without it.

## Licence

MIT, see [LICENSE](LICENSE).
