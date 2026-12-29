# Devpost submission draft: Read My Mail

Draft text for the Devpost form. Lines in [brackets] need your own words or a final number.

## Tagline

Text a photo of a letter, then call. A voice agent explains your mail.

## Try it (put this first, for judges)

Call **+1 (877) 753-4934** and say **"try a sample"**. No photo needed: three made-up letters are built
in (a water bill, a scam "final notice", and a health insurance statement). Or text a photo of any
letter to the same number, then call.

## Inspiration

[Your own words: who you thought of. One real person and one real moment beats any statistic, e.g.
someone you know who has to wait for a relative to read their mail, or who nearly paid a scam letter.]

Millions of people in the US are blind or have low vision, and many more find printed letters hard to
read. Their mail doesn't wait: bills, insurance statements, benefit letters and scams all arrive on
paper. Phone apps that read text aloud read every word in order, including the fine print, and can't
answer "so do I have to pay this?" A phone call can.

## What it does

- Text a photo of a letter to the number, then call it. The agent says who it's from and what it's
  about, then answers questions in plain speech: how much, by when, what happens if it's late.
- Reads phone, account and reference numbers back slowly, digit by digit in the groups printed on the
  letter, and repeats them on request.
- Warns about scams: names the warning signs (gift cards, threats of arrest, "don't tell your bank")
  and says to check with the organization using a number you already trust, never one in the letter.
- Is honest about bad photos: if the amount is under a thumb or cut off, it says so and asks for a
  new photo instead of guessing.
- Lets you talk over it at any time: it stops, listens, and remembers only what you actually heard.
- Remembers your letter for 24 hours so you can call back, and deletes it the moment you say
  "forget my letters". Photos are never stored.
- "Try a sample": three built-in letters so anyone can hear it work in under a minute.

## How we built it

- **Twilio Conversation Relay** runs the live call: speech recognition, text to speech, turn-taking
  and interruptions, over a WebSocket to a Node.js (Fastify) server.
- **Twilio Messaging** receives the photo (MMS webhook). Every Twilio webhook is checked against its
  `X-Twilio-Signature`.
- **Claude** (`claude-opus-5-5`) does two jobs:
  - Reading: the photo is straightened and resized, then Claude extracts the letter into a fixed JSON
    schema (sender, amounts, dates, numbers, action needed, scam signs, full text, and what couldn't
    be read) using structured outputs.
  - Talking: each caller turn streams token by token straight into Conversation Relay, with fast
    mode on, so first words arrive in about half a second.
- Each call's history is append-only (a letter that arrives mid-call is added as a new system
  message), which keeps the prompt cache warm and every reply grounded in the letter.
- A messy-photo test: eleven deliberately bad photos (tilted, dim, thumb over the amount, cut off,
  blurry, upside down, creased), scored so that one wrong or invented number counts as a failure.

## Challenges

- **Silence on a phone call feels broken.** We measured time to first words on every reply and got
  it from about 1.9 seconds to about 0.5 by streaming tokens directly to Twilio and turning on fast
  mode, with a fallback to standard speed if fast mode is busy.
- **Never inventing a number.** A wrong phone number or amount is worse than none. The reader is told
  to report what it can't read, and the messy-photo test treats any invented digit as a failure.
- **Interruptions.** When a caller talks over the agent, the reply stops and the transcript is cut to
  what the caller actually heard, so the agent never assumes they heard the rest.

## Accomplishments

- On the messy-photo test: no invented numbers and no missed scams across eleven bad photos; hidden
  numbers were reported as unreadable. [Update after the next run: one digit on the low-resolution
  photo was misread once in 22 reads.]
- A real, always-on phone line anyone can call, with sample letters so no setup is needed.
- [A quote from a tester who is blind, has low vision, or finds letters hard, if you have one.]

## What we learned

[Your own words. Ideas: how much a half-second pause matters on a call; that "I can't read that part"
builds more trust than a confident guess.]

## What's next

- Text-back summaries once toll-free verification is approved (built, switched off until then).
- More languages: Conversation Relay and Claude both support them.
- A "read it to a family member" option: forward the explanation to someone you trust.

## Built with

twilio-conversation-relay, twilio-messaging, claude, anthropic, node.js, fastify, render

## Links

- Live line: +1 (877) 753-4934
- Website: https://read-my-mail.onrender.com
- Code (MIT): https://github.com/mjcole76/read-my-mail
- Demo video: [YouTube link]
