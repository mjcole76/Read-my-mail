/**
 * Per-caller memory, keyed by phone number, kept only in server memory.
 *
 * Letter photos are never stored: the server reads a photo, keeps the extracted facts, and drops the
 * image. Facts expire after `ttlHours`, and a caller can ask for them to be deleted at any time.
 */
export class CallerStore {
  constructor({ ttlHours = 24, now = () => Date.now(), maxLetters = 3 } = {}) {
    this.ttlMs = ttlHours * 3600_000;
    this.now = now;
    this.maxLetters = maxLetters;
    this.callers = new Map();
  }

  #get(phone) {
    let c = this.callers.get(phone);
    if (!c) {
      c = { letters: [], lastCall: null, calls: 0 };
      this.callers.set(phone, c);
    }
    c.letters = c.letters.filter((l) => this.now() - l.receivedAt < this.ttlMs);
    return c;
  }

  /** Registers a letter that is being read; returns its id. */
  startLetter(phone) {
    const c = this.#get(phone);
    const id = `L${this.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    c.letters.push({ id, receivedAt: this.now(), status: "reading", facts: null, error: null });
    while (c.letters.length > this.maxLetters) c.letters.shift();
    return id;
  }

  finishLetter(phone, id, { facts = null, error = null }) {
    const letter = this.#get(phone).letters.find((l) => l.id === id);
    if (!letter) return;
    letter.status = error ? "failed" : "ready";
    letter.facts = facts;
    letter.error = error;
  }

  letters(phone) {
    return [...this.#get(phone).letters];
  }

  /** Newest first. */
  latestLetter(phone) {
    const ls = this.letters(phone);
    return ls[ls.length - 1] || null;
  }

  recordCall(phone, summary) {
    const c = this.#get(phone);
    c.calls += 1;
    c.lastCall = { at: this.now(), summary };
  }

  profile(phone) {
    const c = this.#get(phone);
    return { calls: c.calls, lastCall: c.lastCall };
  }

  forget(phone) {
    this.callers.delete(phone);
  }
}
