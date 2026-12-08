# Read My Mail: build plan

**Contest:** Twilio Voice AI Hackathon, Track 1 (The Voice AI Agent).
**Deadline:** Sunday, January 25, 2027, 5:00 pm PT (Jan 26, 01:00 UTC). Target: submit Friday, Jan 23.
**Judging:** Feb 4 to 16, 2027. The phone number must stay live and answer reliably all that time.

## The idea

A phone line for people who are blind, have low vision, or find reading hard. They text a photo of a
letter or bill to the number, then call it. A voice agent explains what the letter is, what is owed,
the due date and what to do; answers follow-up questions; reads numbers back slowly; warns about
scam signs; and says plainly when part of the photo is unreadable instead of guessing. It remembers
returning callers for 24 hours and deletes letters on request.

Why it can win (from the YouCam results): a specific person with a real struggle; several Twilio
products working together (Messaging with photos, Conversation Relay voice, optional summary texts);
a wow moment in the first seconds (photo texted, call answered, letter explained); and honesty about
uncertainty as the differentiator.

## Judging criteria to aim at

- **Technology:** Conversation Relay, real-time streaming, interruption handling, low latency, a
  working non-trivial implementation with Claude.
- **Design:** natural turn-taking, a fitting voice, graceful errors, a complete experience.
- **Impact:** a real problem for a specific audience; show it working. A quote from a low-vision tester.
- **Innovation:** clearly more than a support bot on a phone line.
- **Presentation:** a live call working in the first 10 to 15 seconds; who it is for; how Twilio powers it.

## Schedule

| Week | Dates | Goal | Status |
|---|---|---|---|
| 1 | Dec 5 to 13 | Repo, server, letter reader, call session, tests; Twilio account and $25 credit; text registration started | Code done and deployed. Real Claude checked on Render: clean bill and scam letter read correctly; practice calls 2 to 3 s per reply; 11 messy photos with zero wrong or invented numbers (`eval/`). $25 credit approved, arriving by Dec 11 |
| 2 | Dec 14 to 20 | Deploy to Render; first real call; read real letters through /dev/read; tune the reader | |
| 3 | Dec 21 to 27 | The conversation: explanations, slow read-backs, honesty, memory, interruptions; latency | |
| 4 | Dec 28 to Jan 3 | Scam checks, summary text (if registered), deletion, maybe Spanish | |
| 5 | Jan 4 to 10 | Starter instance, latency, a real low-vision tester, sample letters for judges | |
| 6 | Jan 11 to 17 | Video (live call first), screenshots, description, architecture write-up | |
| 7 | Jan 18 to 25 | Buffer; submit by Jan 23 | |

## Accounts and settings (the entrant's steps)

- [ ] Twilio account; $25 hackathon credit requested (form closes Jan 22); upgrade to Pay as you go and redeem it.
- [ ] A US local number with Voice and MMS. Voice webhook: `POST {PUBLIC_BASE_URL}/voice`. Messaging webhook: `POST {PUBLIC_BASE_URL}/sms`.
- [ ] A2P 10DLC registration for summary texts (can take days to weeks; the voice line works without it).
- [ ] Claude API key, set only in Render.
- [ ] Render service from `render.yaml`.
- [ ] Repository public with the MIT licence (done).

## Open questions to settle with real calls

- Agent Connect vs Conversation Relay: built on Conversation Relay (Twilio's Claude starter kit). Try
  Agent Connect once the account is upgraded; switch only if it clearly helps.
- Voice choice (TTS provider and voice) for a warm, clear reading voice.
- Latency at `CALL_EFFORT=low`; fast mode only if needed.
