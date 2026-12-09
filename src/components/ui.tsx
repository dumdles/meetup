"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { initials, type Member } from "@/lib/outing";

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
      <Icon name={icon[theme]} />
    </button>
  );
}

export function TopBar({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  return (
    <header className="topbar">
      <div className="row">{left ?? <Brand />}</div>
      <div className="row">
        {right}
        <ThemeToggle />
      </div>
    </header>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="btn icon-btn" aria-label={label} title={label}>
      <Icon name="back" />
    </Link>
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

export function PageLoading() {
  return (
    <main className="page narrow" aria-busy="true">
      <div className="skeleton" style={{ height: 48 }} />
      <div className="skeleton" style={{ height: 120 }} />
      <div className="skeleton" style={{ height: 220 }} />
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
