// Date and time helpers shared by the browser and the server.
// Dates are plain "YYYY-MM-DD" strings and times are minutes after midnight,
// both in the outing's own time zone. A slot key looks like "2026-12-19T19:00".

export const SLOT_MINUTES = 30;

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function parseDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function isDate(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = parseDate(s);
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function addDays(date: string, n: number) {
  const d = parseDate(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string) {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86400000);
}

export function listDates(start: string, end: string) {
  const out: string[] = [];
  for (let d = start; d <= end && out.length < 60; d = addDays(d, 1)) out.push(d);
  return out;
}

export function slotKey(date: string, minutes: number) {
  return `${date}T${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function parseKey(key: string) {
  const [date, hm] = key.split("T");
  const [h, m] = hm.split(":").map(Number);
  return { date, minutes: h * 60 + m };
}

export function dayParts(date: string) {
  const d = parseDate(date);
  return { dow: DOW[d.getUTCDay()], num: d.getUTCDate(), month: MONTHS[d.getUTCMonth()] };
}

/** "Sat 19 Dec" */
export function formatDay(date: string) {
  const p = dayParts(date);
  return `${p.dow} ${p.num} ${p.month}`;
}

/** "14–20 Dec" or "28 Dec – 3 Jan" */
export function formatDateRange(start: string, end: string) {
  const a = dayParts(start);
  const b = dayParts(end);
  if (start === end) return `${a.num} ${a.month}`;
  if (a.month === b.month) return `${a.num}–${b.num} ${b.month}`;
  return `${a.num} ${a.month} – ${b.num} ${b.month}`;
}

/** 1140 -> "7pm", 1170 -> "7:30pm", 0 or 1440 -> "12am" */
export function formatMinutes(min: number, withSuffix = true) {
  const m = min % 1440;
  const h24 = Math.floor(m / 60);
  const mm = m % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const suffix = withSuffix ? (h24 < 12 ? "am" : "pm") : "";
  return mm === 0 ? `${h12}${suffix}` : `${h12}:${pad(mm)}${suffix}`;
}

/** "7–9pm", "11am–1pm", "8pm–midnight" */
export function formatTimeRange(start: number, end: number) {
  if (end % 1440 === 0 && end !== start) return `${formatMinutes(start)}–midnight`;
  const sameHalf = Math.floor((start % 1440) / 720) === Math.floor((end % 1440) / 720) && end % 1440 !== 0;
  return `${formatMinutes(start, !sameHalf)}–${formatMinutes(end)}`;
}

export function formatDuration(min: number) {
  if (min < 60) return `${min} min`;
  const h = min / 60;
  return Number.isInteger(h) ? `${h} hour${h === 1 ? "" : "s"}` : `${h.toFixed(1)} hours`;
}

/** Turn a wall-clock time in a time zone into a real moment in time. */
export function zonedToUtc(date: string, minutes: number, timeZone: string) {
  const [y, mo, d] = date.split("-").map(Number);
  const naive = Date.UTC(y, mo - 1, d, Math.floor(minutes / 60), minutes % 60);
  let guess = naive - tzOffset(naive, timeZone);
  guess = naive - tzOffset(guess, timeZone);
  return new Date(guess);
}

function tzOffset(at: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(at));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
  return asUtc - Math.floor(at / 1000) * 1000;
}

export function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Today's date in a time zone, as YYYY-MM-DD. */
export function todayIn(timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function shortZoneName(timeZone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" }).formatToParts(new Date());
    return parts.find((p) => p.type === "timeZoneName")?.value ?? timeZone;
  } catch {
    return timeZone;
  }
}
