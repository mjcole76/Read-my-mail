/**
 * A short in-memory log of call events for troubleshooting real calls: what the caller said (as
 * text), how long the first spoken word took, and why a reply stopped. Phone numbers are masked to
 * the last four digits. Entries expire after 24 hours and only the newest `max` are kept.
 */
export class EventLog {
  constructor({ max = 400, ttlMs = 24 * 3600_000, now = () => Date.now() } = {}) {
    Object.assign(this, { max, ttlMs, now });
    this.items = [];
  }
  static mask(phone) {
    const d = String(phone || "").replace(/\D/g, "");
    return d ? `…${d.slice(-4)}` : "unknown";
  }
  add(call, type, data = {}) {
    this.items.push({ at: new Date(this.now()).toISOString(), call, type, ...data });
    if (this.items.length > this.max) this.items.splice(0, this.items.length - this.max);
  }
  list({ call } = {}) {
    const cutoff = this.now() - this.ttlMs;
    this.items = this.items.filter((e) => Date.parse(e.at) >= cutoff);
    return call ? this.items.filter((e) => e.call === call) : [...this.items];
  }
}
