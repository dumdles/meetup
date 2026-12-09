"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { initials, type Member } from "@/lib/outing";
import { AccountButton } from "./account";

// ---------- Icons (simple stroke icons) ----------

const paths = {
  back: <path d="M15 18l-6-6 6-6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  link: (
    <>
      <path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" />
      <path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  share: <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" />,
  download: <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
  auto: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4v16" />
      <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
    </>
  ),
  chevronLeft: <path d="M15 18l-6-6 6-6" />,
  chevronRight: <path d="M9 18l6-6-6-6" />,
  chevronDown: <path d="M6 9l6 6 6-6" />,
  chevronUp: <path d="M18 15l-6-6-6 6" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5" />
      <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 13.8c2.1.8 3.5 3 3.5 6.2" />
    </>
  ),
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  alert: <path d="M12 8v5M12 16.5v.5M10.3 3.9L2.6 17.3A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.7L13.7 3.9a2 2 0 0 0-3.4 0z" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.4 3.6-7.5 8-7.5s8 3.1 8 7.5" />
    </>
  ),
  cloud: <path d="M7 18h10.5a4.5 4.5 0 0 0 .4-9A6 6 0 0 0 6.3 10.6 3.8 3.8 0 0 0 7 18zM9.5 13.5l2 2 3.5-3.5" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
  logout: <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" />,
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M4 7l8 6 8-6" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: <path d="M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7a9.8 9.8 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" />,
  crown: <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z" />,
  lock: (
    <>
      <rect x="4" y="10" width="16" height="11" rx="3" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </>
  ),
  refresh: <path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4" />,
  door: <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h8M14 3l5 2v14l-5 2V3zM11 12h.01" />,
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 20, stroke = 2.4 }: { name: IconName; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

// ---------- Brand ----------

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
      <rect width="36" height="36" rx="11" fill="var(--grape)" />
      <circle cx="13" cy="14" r="4.2" fill="#fff" />
      <circle cx="23.5" cy="14" r="4.2" fill="var(--peach)" />
      <path d="M5.5 28.5c0-4.4 3.4-7.5 7.5-7.5s7.5 3.1 7.5 7.5" fill="#fff" />
      <path d="M16 28.5c0-4.4 3.4-7.5 7.5-7.5s7.5 3.1 7.5 7.5" fill="var(--peach)" />
    </svg>
  );
}

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Meetup home">
      <Logo />
      Meetup
    </Link>
  );
}

// ---------- Theme ----------

type Theme = "system" | "light" | "dark";
const THEME_KEY = "meetup:theme";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => {
    const t = localStorage.getItem(THEME_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the saved choice once, after hydration
    if (t === "light" || t === "dark") setTheme(t);
  }, []);
  const next: Record<Theme, Theme> = { system: "light", light: "dark", dark: "system" };
  const label: Record<Theme, string> = { system: "Theme: matches your device", light: "Theme: light", dark: "Theme: dark" };
  const icon: Record<Theme, IconName> = { system: "auto", light: "sun", dark: "moon" };
  function cycle() {
    const t = next[theme];
    setTheme(t);
    if (t === "system") {
      localStorage.removeItem(THEME_KEY);
      delete document.documentElement.dataset.theme;
    } else {
      localStorage.setItem(THEME_KEY, t);
      document.documentElement.dataset.theme = t;
    }
  }
  return (
    <button type="button" className="btn icon-btn" onClick={cycle} aria-label={`${label[theme]}. Tap to change.`} title={label[theme]}>
      <span className="icon-swap" key={theme}>
        <Icon name={icon[theme]} />
      </span>
    </button>
  );
}

export function TopBar({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  return (
    <header className="topbar">
      <div className="row" style={{ minWidth: 0 }}>{left ?? <Brand />}</div>
      <div className="row" style={{ gap: 8 }}>
        {right}
        <ThemeToggle />
        <AccountButton />
      </div>
    </header>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="btn icon-btn" aria-label={label} title={label} transitionTypes={["nav-back"]}>
      <Icon name="back" />
    </Link>
  );
}

/** The Google "G", in its own colours. */
export function GoogleLogo({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

// ---------- People ----------

export function Avatar({ member, me, pending, size }: { member: Pick<Member, "name" | "color">; me?: boolean; pending?: boolean; size?: number }) {
  const style = size ? { width: size, height: size, fontSize: Math.round(size / 3) } : undefined;
  return (
    <span
      className={`avatar${me ? " me" : ""}${pending ? " pending" : ""}`}
      style={{ ...style, background: me ? undefined : `var(--av-${member.color % 8})` }}
      title={member.name}
      aria-label={member.name}
      role="img"
    >
      {me ? "You" : initials(member.name)}
    </span>
  );
}

export function AvatarStack({ members, meId, max = 5, size }: { members: Member[]; meId?: string; max?: number; size?: number }) {
  const sorted = [...members].sort((a, b) => (a.id === meId ? -1 : b.id === meId ? 1 : 0));
  const shown = sorted.slice(0, max);
  const extra = sorted.length - shown.length;
  return (
    <span className="avatar-stack">
      {shown.map((m) => (
        <Avatar key={m.id} member={m} me={m.id === meId} size={size} />
      ))}
      {extra > 0 && <Avatar member={{ name: `+${extra}`, color: 0 }} size={size} />}
    </span>
  );
}

// ---------- States ----------

/** Placeholder shapes with a shimmer while a page loads. `wide` matches the two-column pages. */
export function PageLoading({ wide }: { wide?: boolean }) {
  return (
    <main className={`page${wide ? "" : " narrow"}`} aria-busy="true">
      <div className="row spread">
        <div className="skeleton" style={{ width: 44, height: 44, borderRadius: 14 }} />
        <div className="skeleton" style={{ width: 96, height: 44, borderRadius: 14 }} />
      </div>
      <div className="stack" style={{ gap: 10 }}>
        <div className="skeleton" style={{ height: 40, width: "62%", borderRadius: 12 }} />
        <div className="skeleton" style={{ height: 18, width: "40%", borderRadius: 8 }} />
      </div>
      <div className={wide ? "loading-grid" : "stack"}>
        <div className="skeleton" style={{ height: 260, borderRadius: 24 }} />
        <div className="skeleton" style={{ height: 180, borderRadius: 24 }} />
      </div>
      <span className="visually-hidden">Loading…</span>
    </main>
  );
}

export function ErrorState({ title, message, retry }: { title: string; message: string; retry?: () => void }) {
  return (
    <main className="page narrow">
      <TopBar />
      <div className="card fade-in" role="alert">
        <h2>{title}</h2>
        <p className="muted">{message}</p>
        <div className="row wrap">
          {retry && (
            <button type="button" className="btn primary" onClick={retry}>
              Try again
            </button>
          )}
          <Link href="/" className="btn">
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
