import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactNode } from "react";
import { initials } from "./outing";

// Shared pieces for the link-preview images (1200 x 630) that chat apps show.

export const OG_SIZE = { width: 1200, height: 630 };

export const C = {
  bg: "#F4F2FB",
  surface: "#FFFFFF",
  line: "#E4E0F2",
  ink: "#17152B",
  muted: "#615C7A",
  grape: "#5B3DF5",
  grapeDeep: "#4A2BE0",
  grapeSoft: "#EAE5FE",
  grapeSoftInk: "#3F24C9",
  peach: "#FF8A5B",
  peachSoft: "#FFE6DB",
  peachInk: "#8A3412",
  mintSoft: "#DDF5EA",
  mintInk: "#157A52",
  mint: "#157A52",
};

export const HEAT = ["#FFFFFF", "#EAE5FE", "#D3C9FD", "#B3A1FB", "#8E76F8", "#6D51F6", "#4A2BE0"];
const AVATARS = ["#D9D2FF", "#C9EEDF", "#FFE9A8", "#CFE6FF", "#FFD9E6", "#E3F2C4", "#FFD8B8", "#D6F0F5"];

const dir = join(process.cwd(), "src/assets/fonts");
let fontsPromise: ReturnType<typeof loadFonts> | null = null;

async function loadFonts() {
  const [display, medium, bold] = await Promise.all([
    readFile(join(dir, "Bricolage-ExtraBold.ttf")),
    readFile(join(dir, "Inter-Medium.ttf")),
    readFile(join(dir, "Inter-Bold.ttf")),
  ]);
  return [
    { name: "Bricolage", data: display, weight: 800 as const, style: "normal" as const },
    { name: "Inter", data: medium, weight: 500 as const, style: "normal" as const },
    { name: "Inter", data: bold, weight: 700 as const, style: "normal" as const },
  ];
}

export function ogFonts() {
  fontsPromise ??= loadFonts();
  return fontsPromise;
}

/** Shorten long text so it fits, ending with "…". */
export function clamp(s: string, max: number) {
  return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;
}

export function Logo({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36">
      <rect width="36" height="36" rx="11" fill={C.grape} />
      <circle cx="13" cy="14" r="4.2" fill="#fff" />
      <circle cx="23.5" cy="14" r="4.2" fill={C.peach} />
      <path d="M5.5 28.5c0-4.4 3.4-7.5 7.5-7.5s7.5 3.1 7.5 7.5" fill="#fff" />
      <path d="M16 28.5c0-4.4 3.4-7.5 7.5-7.5s7.5 3.1 7.5 7.5" fill={C.peach} />
    </svg>
  );
}

export function Brand({ color = C.ink }: { color?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <Logo size={52} />
      <div style={{ fontFamily: "Bricolage", fontSize: 38, color, letterSpacing: -0.5 }}>Meetup</div>
    </div>
  );
}

export function Pill({ children, bg, color }: { children: ReactNode; bg: string; color: string }) {
  return (
    <div style={{ display: "flex", padding: "10px 22px", borderRadius: 999, background: bg, color, fontFamily: "Inter", fontWeight: 700, fontSize: 24, letterSpacing: 1.5, textTransform: "uppercase" }}>
      {children}
    </div>
  );
}

export function Avatars({ people, size = 64, ring = C.bg, max = 5 }: { people: { name: string; color: number }[]; size?: number; ring?: string; max?: number }) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  const items = [...shown.map((p) => ({ label: initials(p.name), bg: AVATARS[p.color % 8] })), ...(extra > 0 ? [{ label: `+${extra}`, bg: C.grapeSoft }] : [])];
  return (
    <div style={{ display: "flex" }}>
      {items.map((it, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: size,
            height: size,
            borderRadius: size,
            background: it.bg,
            border: `5px solid ${ring}`,
            marginLeft: i === 0 ? 0 : -size / 5,
            fontFamily: "Inter",
            fontWeight: 700,
            fontSize: size * 0.34,
            color: C.ink,
          }}
        >
          {it.label}
        </div>
      ))}
    </div>
  );
}

/** A small free-time grid: rows of heat levels (0–6), optional day labels on top. */
export function HeatGrid({ rows, days, cell = 52, gap = 8 }: { rows: number[][]; days?: { dow: string; num: number }[]; cell?: number; gap?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap }}>
      {days && (
        <div style={{ display: "flex", gap }}>
          {days.map((d, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: cell }}>
              <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 17, color: C.muted }}>{d.dow}</div>
              <div style={{ fontFamily: "Bricolage", fontSize: 28, color: C.ink }}>{String(d.num)}</div>
            </div>
          ))}
        </div>
      )}
      {rows.map((r, i) => (
        <div key={i} style={{ display: "flex", gap }}>
          {r.map((level, j) => (
            <div key={j} style={{ width: cell, height: cell * 0.72, borderRadius: 12, background: HEAT[level], border: level === 0 ? `2px solid ${C.line}` : "2px solid transparent" }} />
          ))}
        </div>
      ))}
    </div>
  );
}

const SAMPLE = [
  [0, 1, 0, 2, 3, 4, 2],
  [1, 2, 1, 3, 5, 6, 3],
  [1, 3, 2, 3, 5, 6, 4],
  [0, 2, 2, 2, 4, 5, 3],
  [0, 1, 1, 1, 2, 3, 1],
];

/** The generic Meetup card, used for the home page and as a fallback. */
export function GenericCard() {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", background: C.bg, padding: 72, gap: 56, alignItems: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%", flex: 1 }}>
        <Brand />
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontFamily: "Bricolage", fontSize: 76, lineHeight: 1.02, letterSpacing: -2, color: C.ink }}>Plan the hang, not the group chat.</div>
          <div style={{ fontFamily: "Inter", fontWeight: 500, fontSize: 30, lineHeight: 1.35, color: C.muted }}>Find a time that works for everyone. No accounts, just your name.</div>
        </div>
      </div>
      <div style={{ display: "flex", background: C.surface, borderRadius: 40, padding: 36 }}>
        <HeatGrid rows={SAMPLE} days={["M", "T", "W", "T", "F", "S", "S"].map((d, i) => ({ dow: d, num: 14 + i }))} cell={50} />
      </div>
    </div>
  );
}
