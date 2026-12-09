"use client";
// Browser-only helpers: who you are in each group (kept on this device) and API calls.
import { useCallback, useLayoutEffect, useRef } from "react";

export type Identity = {
  slug: string;
  groupName: string;
  memberId: string;
  memberName: string;
  token: string;
  joinedAt: number;
};

const KEY = "meetup:identities";
/** Fired on `window` whenever this device's groups change. `detail.source` is "local" or "sync". */
export const IDENTITIES_EVENT = "meetup:identities";

function writeIdentities(all: Record<string, Identity>, source: "local" | "sync" = "local") {
  localStorage.setItem(KEY, JSON.stringify(all));
  window.dispatchEvent(new CustomEvent(IDENTITIES_EVENT, { detail: { source } }));
}

export function getIdentities(): Record<string, Identity> {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function getIdentity(slug: string): Identity | null {
  return getIdentities()[slug] ?? null;
}

export function saveIdentity(id: Identity) {
  const all = getIdentities();
  all[id.slug] = id;
  writeIdentities(all);
}

export function updateGroupName(slug: string, groupName: string) {
  const all = getIdentities();
  if (all[slug] && all[slug].groupName !== groupName) {
    all[slug].groupName = groupName;
    writeIdentities(all);
  }
}

export function removeIdentity(slug: string) {
  const all = getIdentities();
  if (!all[slug]) return;
  delete all[slug];
  writeIdentities(all);
}

export type SyncNotice =
  | { kind: "gone"; slug: string }
  | { kind: "other-account"; slug: string; groupName: string; memberName: string }
  | { kind: "switched"; slug: string; groupName: string; from: string; to: string };

export type SyncResult = {
  memberships: { slug: string; groupName: string; memberId: string; memberName: string; token?: string }[];
  notices: SyncNotice[];
};

/** Merge what the account knows into this device's groups. */
export function applySync(res: SyncResult) {
  const all = getIdentities();
  for (const n of res.notices) if (n.kind === "gone") delete all[n.slug];
  for (const m of res.memberships) {
    const cur = all[m.slug];
    if (m.token) {
      all[m.slug] = { slug: m.slug, groupName: m.groupName, memberId: m.memberId, memberName: m.memberName, token: m.token, joinedAt: cur?.joinedAt ?? Date.now() };
    } else if (cur && cur.memberId === m.memberId) {
      cur.groupName = m.groupName;
      cur.memberName = m.memberName;
    }
  }
  writeIdentities(all, "sync");
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public data: Record<string, unknown>) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  opts: { method?: string; body?: unknown; token?: string; signal?: AbortSignal } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  if (opts.token) headers["x-member-token"] = opts.token;
  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? "GET",
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      cache: "no-store",
      signal: opts.signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "Can't reach the server. Check your connection.", {});
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? "Something went wrong.", data);
  return data as T;
}

export function deviceTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** Share a link with the phone's share sheet, or copy it on desktop. */
export async function shareOrCopy(data: { title: string; text: string; url: string }): Promise<"shared" | "copied" | "failed"> {
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  const coarse = window.matchMedia?.("(pointer: coarse)").matches;
  if (nav.share && coarse) {
    try {
      await nav.share(data);
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "failed";
    }
  }
  try {
    await navigator.clipboard.writeText(`${data.text} ${data.url}`.trim());
    return "copied";
  } catch {
    return "failed";
  }
}

/**
 * Next.js keeps the last few pages alive in the background, forms and all. Call the
 * returned function once a form has been sent: `reset` then runs as soon as the page
 * is hidden, so the form is empty next time. A half-written draft is left alone.
 */
/** Close a pop-up when its page is hidden (Next.js keeps visited pages alive), so it never comes back open. */
export function useCloseOnHide(setOpen: (open: boolean) => void) {
  useLayoutEffect(() => () => setOpen(false), [setOpen]);
}

export function useResetWhenHidden(reset: () => void) {
  const pending = useRef(false);
  const latest = useRef(reset);
  useLayoutEffect(() => {
    latest.current = reset;
  });
  useLayoutEffect(
    () => () => {
      if (!pending.current) return;
      pending.current = false;
      latest.current();
    },
    [],
  );
  return useCallback(() => {
    pending.current = true;
  }, []);
}

/** A quick side-to-side shake, for "that didn't work". Skipped when the device asks for less motion. */
export function shake(el: Element | null) {
  if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  el.animate(
    [{ transform: "none" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-4px)" }, { transform: "translateX(4px)" }, { transform: "none" }],
    { duration: 420, easing: "ease-out" },
  );
}
