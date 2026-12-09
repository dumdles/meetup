import { ImageResponse } from "next/og";
import { Avatars, Brand, C, GenericCard, HeatGrid, OG_SIZE, Pill, clamp, ogFonts } from "@/lib/og";
import { slotCounts } from "@/lib/outing";
import { getOutingPreview } from "@/lib/preview";
import { SLOT_MINUTES, dayParts, formatDateRange, formatDuration, formatTimeRange, listDates, parseKey, slotKey } from "@/lib/time";

export const alt = "An outing on Meetup";
export const size = OG_SIZE;
export const contentType = "image/png";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS: Record<string, string> = { Sun: "Sunday", Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday" };

export default async function Image({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const [p, fonts] = await Promise.all([getOutingPreview(slug, id), ogFonts()]);
  if (!p) return new ImageResponse(<GenericCard />, { ...OG_SIZE, fonts });
  const { outing: o, members, group } = p;
  const title = clamp(o.title, 52);
  const titleSize = title.length > 34 ? 64 : title.length > 18 ? 80 : 96;
  const replied = Object.keys(p.availability).length;
  const locked = o.finalStart && o.finalEnd ? { s: parseKey(o.finalStart), e: parseKey(o.finalEnd) } : null;
  const lockedBy = o.lockedBy ? members.find((m) => m.id === o.lockedBy)?.name : null;

  let right;
  if (locked) {
    const d = dayParts(locked.s.date);
    const month = MONTHS[Number(locked.s.date.slice(5, 7)) - 1];
    right = (
      <div style={{ display: "flex", flexDirection: "column", width: 380, borderRadius: 40, overflow: "hidden", background: C.surface }}>
        <div style={{ display: "flex", justifyContent: "center", padding: "22px 0", background: C.grape, color: "#FFFFFF", fontFamily: "Inter", fontWeight: 700, fontSize: 30, letterSpacing: 3, textTransform: "uppercase" }}>{month}</div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "8px 0 36px" }}>
          <div style={{ fontFamily: "Bricolage", fontSize: 200, lineHeight: 1, color: C.ink, letterSpacing: -6 }}>{String(d.num)}</div>
          <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 34, color: C.ink }}>{WEEKDAYS[d.dow]}</div>
          <div style={{ display: "flex", marginTop: 18, padding: "10px 24px", borderRadius: 999, background: C.grapeSoft, color: C.grapeSoftInk, fontFamily: "Inter", fontWeight: 700, fontSize: 30 }}>
            {formatTimeRange(locked.s.minutes, locked.e.minutes)}
          </div>
        </div>
      </div>
    );
  } else {
    // A mini heatmap of the first week, with up to 6 evenly spaced rows.
    const counts = slotCounts(p.availability);
    const dates = listDates(o.startDate, o.endDate).slice(0, 7);
    const totalRows = (o.dayEnd - o.dayStart) / SLOT_MINUTES;
    const step = Math.max(1, Math.ceil(totalRows / 6));
    const rows: number[][] = [];
    for (let r = 0; r < totalRows; r += step) {
      const m = o.dayStart + r * SLOT_MINUTES;
      rows.push(
        dates.map((date) => {
          const free = counts.get(slotKey(date, m))?.length ?? 0;
          return free === 0 ? 0 : Math.min(6, Math.max(1, Math.round((free / Math.max(members.length, 1)) * 6)));
        }),
      );
    }
    const cell = dates.length > 5 ? 50 : 64;
    right = (
      <div style={{ display: "flex", background: C.surface, borderRadius: 40, padding: 34 }}>
        <HeatGrid rows={rows} days={dates.map((d) => ({ dow: dayParts(d).dow, num: dayParts(d).num }))} cell={cell} />
      </div>
    );
  }

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: C.bg, padding: 64, gap: 48, alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%", flex: 1 }}>
          <Brand />
          <div style={{ display: "flex", flexDirection: "column", gap: 20, alignItems: "flex-start" }}>
            {locked ? (
              <Pill bg={C.mintSoft} color={C.mintInk}>
                It&apos;s on!
              </Pill>
            ) : (
              <Pill bg={C.peachSoft} color={C.peachInk}>
                Pick your free times
              </Pill>
            )}
            <div style={{ fontFamily: "Bricolage", fontSize: titleSize, lineHeight: 1.04, letterSpacing: -2, color: C.ink }}>{title}</div>
            <div style={{ fontFamily: "Inter", fontWeight: 500, fontSize: 30, color: C.muted }}>
              {locked
                ? `${clamp(group.name, 28)}${lockedBy ? ` · locked in by ${clamp(lockedBy, 16)}` : ""}`
                : `${formatDateRange(o.startDate, o.endDate)} · ${formatTimeRange(o.dayStart, o.dayEnd)} · ${formatDuration(o.duration)}`}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            {members.length > 0 && <Avatars people={members} size={64} />}
            <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 28, color: C.ink }}>
              {locked ? `${members.length} ${members.length === 1 ? "person" : "people"} in ${clamp(group.name, 22)}` : `${replied} of ${members.length} replied`}
            </div>
          </div>
        </div>
        {right}
      </div>
    ),
    { ...OG_SIZE, fonts },
  );
}
