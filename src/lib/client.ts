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
  localStorage.setItem(KEY, JSON.stringify(all));
}

export function updateGroupName(slug: string, groupName: string) {
  const all = getIdentities();
  if (all[slug] && all[slug].groupName !== groupName) {
    all[slug].groupName = groupName;
    localStorage.setItem(KEY, JSON.stringify(all));
  }
}

export function removeIdentity(slug: string) {
  const all = getIdentities();
  delete all[slug];
  localStorage.setItem(KEY, JSON.stringify(all));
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
