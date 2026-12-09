// Shared types and the "best time" maths. Used by both browser and server.
import { SLOT_MINUTES, listDates, slotKey } from "./time";

/** `hasAccount`: this member is saved to an account, so it can be recovered on another device. */
export type Member = { id: string; name: string; color: number; hasPin: boolean; hasAccount?: boolean };

export type Outing = {
  id: string;
  title: string;
  notes: string | null;
  startDate: string;
  endDate: string;
  dayStart: number;
  dayEnd: number;
  duration: number;
  timezone: string;
  createdBy: string | null;
  finalStart: string | null;
  finalEnd: string | null;
  lockedBy: string | null;
};

export type OutingSummary = Outing & { responded: string[] };

export type GroupData = {
  /** `organiserId`: who can rename the group, remove people or delete it. */
  group: { slug: string; name: string; organiserId: string | null };
  members: Member[];
  outings: OutingSummary[];
};

export type OutingData = {
  group: { slug: string; name: string };
  members: Member[];
  outing: Outing;
  /** member id -> slot keys they are free */
  availability: Record<string, string[]>;
};

export type Window = {
  date: string;
  start: number;
  end: number;
  free: string[];
  cant: string[];
};

/** Every slot key an outing covers, in order. */
export function outingSlots(o: Pick<Outing, "startDate" | "endDate" | "dayStart" | "dayEnd">) {
  const keys: string[] = [];
  for (const date of listDates(o.startDate, o.endDate)) {
    for (let m = o.dayStart; m < o.dayEnd; m += SLOT_MINUTES) keys.push(slotKey(date, m));
  }
  return keys;
}

/** Count of free people per slot. */
export function slotCounts(availability: Record<string, string[]>) {
  const counts = new Map<string, string[]>();
  for (const [memberId, slots] of Object.entries(availability)) {
    for (const s of slots) {
      const list = counts.get(s);
      if (list) list.push(memberId);
      else counts.set(s, [memberId]);
    }
  }
  return counts;
}

/**
 * The best non-overlapping windows of `duration` minutes, ranked by how many
 * people who replied are free for the whole window, then by date.
 */
export function bestWindows(o: Outing, availability: Record<string, string[]>, limit = 3): Window[] {
  const respondents = Object.keys(availability);
  if (respondents.length === 0) return [];
  const free = new Map<string, Set<string>>();
  for (const [memberId, slots] of Object.entries(availability)) {
    for (const s of slots) {
      let set = free.get(s);
      if (!set) free.set(s, (set = new Set()));
      set.add(memberId);
    }
  }
  const need = Math.max(1, Math.round(o.duration / SLOT_MINUTES));
  const candidates: Window[] = [];
  for (const date of listDates(o.startDate, o.endDate)) {
    for (let start = o.dayStart; start + need * SLOT_MINUTES <= o.dayEnd; start += SLOT_MINUTES) {
      const ok = respondents.filter((m) => {
        for (let k = 0; k < need; k++) {
          if (!free.get(slotKey(date, start + k * SLOT_MINUTES))?.has(m)) return false;
        }
        return true;
      });
      if (ok.length > 0) {
        candidates.push({
          date,
          start,
          end: start + need * SLOT_MINUTES,
          free: ok,
          cant: respondents.filter((m) => !ok.includes(m)),
        });
      }
    }
  }
  candidates.sort((a, b) => b.free.length - a.free.length || a.date.localeCompare(b.date) || a.start - b.start);
  const picked: Window[] = [];
  for (const c of candidates) {
    if (picked.some((p) => p.date === c.date && c.start < p.end && p.start < c.end)) continue;
    picked.push(c);
    if (picked.length >= limit) break;
  }
  return picked;
}

export const MEMBER_COLORS = 8;

export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/** "Wei Ling", "Wei Ling and Arjun", "Wei Ling, Arjun and Mei" */
export function joinNames(names: string[]) {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
