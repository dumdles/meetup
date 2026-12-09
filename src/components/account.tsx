"use client";
// Optional accounts. While signed in, this device's groups are saved to the account,
// and groups saved from other devices are added here.
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { authClient } from "@/lib/auth-client";
import type { AccountsConfig } from "@/lib/auth-config";
import { applySync, getIdentities, IDENTITIES_EVENT, type SyncNotice, type SyncResult } from "@/lib/client";
import { initials } from "@/lib/outing";
import { Icon } from "./ui";

export type AccountUser = { id: string; name: string; email: string; image?: string | null };
type Status = "off" | "loading" | "signed-out" | "signed-in";

type AccountState = {
  config: AccountsConfig;
  status: Status;
  user: AccountUser | null;
  notices: SyncNotice[];
  lastSynced: number | null;
  /** Re-read the session (after signing in or out). */
  refresh: () => Promise<AccountUser | null>;
  sync: () => Promise<void>;
};

const OFF: AccountsConfig = { enabled: false, google: false, passwordReset: false };
const AccountContext = createContext<AccountState>({
  config: OFF,
  status: "off",
  user: null,
  notices: [],
  lastSynced: null,
  refresh: async () => null,
  sync: async () => {},
});

export const useAccount = () => useContext(AccountContext);

export function AccountProvider({ config, children }: { config: AccountsConfig; children: ReactNode }) {
  const [status, setStatus] = useState<Status>(config.enabled ? "loading" : "off");
  const [user, setUser] = useState<AccountUser | null>(null);
  const [notices, setNotices] = useState<SyncNotice[]>([]);
  const [lastSynced, setLastSynced] = useState<number | null>(null);
  const syncing = useRef(false);
  const lastSyncAt = useRef(0);

  const refresh = useCallback(async () => {
    if (!config.enabled) return null;
    try {
      const { data } = await authClient().getSession();
      const u = data?.user ? { id: data.user.id, name: data.user.name, email: data.user.email, image: data.user.image } : null;
      setUser(u);
      setStatus(u ? "signed-in" : "signed-out");
      return u;
    } catch {
      setStatus("signed-out");
      return null;
    }
  }, [config.enabled]);

  const sync = useCallback(async () => {
    if (syncing.current) return;
    syncing.current = true;
    try {
      const memberships = Object.values(getIdentities()).map((i) => ({ slug: i.slug, token: i.token }));
      const res = await fetch("/api/account/sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ memberships }),
      });
      if (res.status === 401) {
        setUser(null);
        setStatus("signed-out");
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as SyncResult;
      applySync(data);
      setNotices(data.notices.filter((n) => n.kind !== "gone"));
      lastSyncAt.current = Date.now();
      setLastSynced(lastSyncAt.current);
    } catch {
      // Offline or a hiccup: try again next time.
    } finally {
      syncing.current = false;
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the session lives on the server; read it once after hydration
    refresh();
  }, [refresh]);

  // While signed in: sync now, whenever this device joins or leaves a group, and on return to the tab.
  useEffect(() => {
    if (!user) return;
    let timer: ReturnType<typeof setTimeout> | undefined = setTimeout(sync, 0);
    const onChange = (e: Event) => {
      if ((e as CustomEvent).detail?.source === "sync") return;
      clearTimeout(timer);
      timer = setTimeout(sync, 300);
    };
    const onFocus = () => {
      if (Date.now() - lastSyncAt.current > 60_000) sync();
    };
    window.addEventListener(IDENTITIES_EVENT, onChange);
    window.addEventListener("focus", onFocus);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(IDENTITIES_EVENT, onChange);
      window.removeEventListener("focus", onFocus);
    };
  }, [user, sync]);

  return <AccountContext.Provider value={{ config, status, user, notices, lastSynced, refresh, sync }}>{children}</AccountContext.Provider>;
}

/** Round picture for the signed-in account: their Google photo, or initials. */
export function AccountAvatar({ user, size = 36 }: { user: AccountUser; size?: number }) {
  if (user.image) {
    // eslint-disable-next-line @next/next/no-img-element -- a small avatar from Google; not worth image optimisation
    return <img className="account-avatar" src={user.image} alt="" width={size} height={size} referrerPolicy="no-referrer" />;
  }
  return (
    <span className="account-avatar" style={{ width: size, height: size, fontSize: Math.round(size / 2.6) }} aria-hidden="true">
      {initials(user.name || user.email)}
    </span>
  );
}

/** Top-bar button: "Sign in", or your avatar when signed in. */
export function AccountButton() {
  const { status, user } = useAccount();
  if (status === "off") return null;
  if (status === "loading") return <span className="icon-btn account-skel" aria-hidden="true" />;
  if (user) {
    return (
      <Link href="/account" className="account-btn" aria-label={`Your account (${user.email})`} title={user.email} transitionTypes={["nav-forward"]}>
        <AccountAvatar user={user} size={36} />
      </Link>
    );
  }
  return (
    <Link href="/account" className="btn small signin-btn" transitionTypes={["nav-forward"]}>
      <Icon name="user" size={18} />
      <span>Sign in</span>
    </Link>
  );
}

/** A friendly nudge to save this device's groups to an account. */
export function SaveGroupsCard({ count }: { count: number }) {
  const { status } = useAccount();
  if (status !== "signed-out" || count === 0) return null;
  return (
    <Link href="/account" className="save-card fade-in" transitionTypes={["nav-forward"]}>
      <span className="save-card-icon">
        <Icon name="cloud" size={22} />
      </span>
      <span className="stack" style={{ gap: 2, minWidth: 0 }}>
        <strong>Keep your groups safe</strong>
        <span className="small muted">
          {count === 1 ? "Your group lives" : `Your ${count} groups live`} on this device only. Save {count === 1 ? "it" : "them"} to an account to use any phone or computer.
        </span>
      </span>
      <Icon name="chevronRight" />
    </Link>
  );
}
