# Demo video script draft: Read My Mail

Target length about 2:30 (the limit is under 3:00). The live call starts within the first 10 seconds.
Film the phone screen and a real paper letter; record the call audio from the phone (speakerphone into
a second recorder, or a call-recording app). Use a fictional or sample letter on camera, never your own
mail. Times are approximate.

## 0:00-0:10 Cold open: the call is already happening

**On screen:** a hand holding a phone on speaker, a crumpled envelope on the table. Caption:
"Read My Mail: +1 (877) 753-4934".

**Audio (live):** the agent's greeting: "Hi, this is Read My Mail..." Caller: "I got a letter that
says I'll be arrested if I don't pay. Is this real?"

## 0:10-0:40 The scam catch (the wow moment)

**On screen:** the "final notice" letter on the table. The caller texts a photo of it, then calls.

**Audio (live):** the greeting warns before anything else: "it shows strong signs of a scam, so please
don't send money or call any number in it yet." Then the agent names the signs: gift cards, arrest in
24 hours, "don't tell your bank". Caller: "Should I call Agent Miller?" Agent: "No, please don't..."

**Caption:** "It names the warning signs, and never says a letter is definitely safe."

## 0:40-1:10 An everyday bill, and talking over it

**On screen:** a water bill. Photo texted, call placed.

**Audio (live):** "How much do I owe?" Then, while the agent is mid-sentence, the caller interrupts:
"Wait, read me the phone number slowly." It stops at once and reads "one, eight hundred, ... five five
five, ... zero one nine nine."

**Caption:** "Talk over it any time. It stops and listens."

## 1:10-1:35 Honest about bad photos

**On screen:** a photo with a thumb over the amount.

**Audio (live):** "I can see the bill is from Riverside Water, but the amount due is covered in the
photo, so I don't want to guess. Could you send another photo?"

**Caption:** "Messy-photo test: 11 bad photos, no invented numbers." [confirm against the latest run]

## 1:35-2:00 How it works

**On screen:** the diagram from the README, then a few seconds of code (`src/conversation.js`).

**Voice-over:** "Twilio Conversation Relay runs the call: speech recognition, the voice, and
interruptions. Twilio Messaging brings in the photo. Claude reads the letter into structured facts,
then talks it through, streaming every word straight to Twilio with fast mode, so it answers in about
half a second. Photos are never stored, and the letter is forgotten after 24 hours or when you ask."

## 2:00-2:20 Who it's for

**On screen:** [your tester, with permission, or text on a plain background]

**Voice-over / quote:** [one sentence from someone who is blind, has low vision, or finds letters hard]

## 2:20-2:30 Call to action

**On screen:** big number and URL.

**Voice-over:** "Call +1 (877) 753-4934 and say 'try a sample'. Read My Mail."

## Checklist before recording

- Fast mode on (`CLAUDE_FAST_MODE=true`) and the voice chosen.
- Do a full practice call first: the server keeps letters for 24 hours, so use a phone that hasn't
  sent a letter in that time, or say "forget my letters" between takes.
- Captions for every spoken line (judges may watch muted).
- Name Twilio Conversation Relay and Claude both on screen and in the audio.
