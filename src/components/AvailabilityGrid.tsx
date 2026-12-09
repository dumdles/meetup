"use client";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { Outing } from "@/lib/outing";
import { SLOT_MINUTES, dayParts, formatDateRange, formatDay, formatMinutes, listDates, slotKey } from "@/lib/time";
import { Icon } from "./ui";

type Cell = [row: number, col: number];
type Drag = { a: Cell; b: Cell; add: boolean };

const DAYS_PER_PAGE = 7;

export function AvailabilityGrid({
  outing,
  mode,
  mine,
  onChange,
  counts,
  total,
  highlight,
  inspect,
  onInspect,
}: {
  outing: Outing;
  mode: "me" | "all";
  mine: Set<string>;
  onChange: (next: Set<string>) => void;
  counts: Map<string, string[]>;
  total: number;
  highlight?: Set<string>;
  inspect: string | null;
  onInspect: (slot: string | null) => void;
}) {
  const dates = useMemo(() => listDates(outing.startDate, outing.endDate), [outing.startDate, outing.endDate]);
  const pages = Math.ceil(dates.length / DAYS_PER_PAGE);
  const [page, setPage] = useState(0);
  const pageDates = dates.slice(page * DAYS_PER_PAGE, page * DAYS_PER_PAGE + DAYS_PER_PAGE);
  const rows = useMemo(() => {
    const r: number[] = [];
    for (let m = outing.dayStart; m < outing.dayEnd; m += SLOT_MINUTES) r.push(m);
    return r;
  }, [outing.dayStart, outing.dayEnd]);

  // Jump to the page holding the highlighted best time.
  const firstHighlight = highlight && highlight.size ? [...highlight][0].slice(0, 10) : null;
  useEffect(() => {
    if (!firstHighlight) return;
    const i = dates.indexOf(firstHighlight);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follow the selected option to its week
    if (i >= 0) setPage(Math.floor(i / DAYS_PER_PAGE));
  }, [firstHighlight, dates]);

  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const key = (r: number, c: number) => slotKey(pageDates[c], rows[r]);

  function cellAt(x: number, y: number): Cell | null {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-r]");
    if (!el || !bodyRef.current?.contains(el)) return null;
    return [Number(el.dataset.r), Number(el.dataset.c)];
  }

  function setDragBoth(d: Drag | null) {
    dragRef.current = d;
    setDrag(d);
  }

  function inRect(d: Drag, r: number, c: number) {
    return r >= Math.min(d.a[0], d.b[0]) && r <= Math.max(d.a[0], d.b[0]) && c >= Math.min(d.a[1], d.b[1]) && c <= Math.max(d.a[1], d.b[1]);
  }

  function commit() {
    const d = dragRef.current;
    if (!d) return;
    const next = new Set(mine);
    for (let r = Math.min(d.a[0], d.b[0]); r <= Math.max(d.a[0], d.b[0]); r++) {
      for (let c = Math.min(d.a[1], d.b[1]); c <= Math.max(d.a[1], d.b[1]); c++) {
        if (d.add) next.add(key(r, c));
        else next.delete(key(r, c));
      }
    }
    setDragBoth(null);
    onChange(next);
  }

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-r]");
    if (!target) return;
    e.preventDefault();
    const cell: Cell = [Number(target.dataset.r), Number(target.dataset.c)];
    if (mode === "all") {
      const k = key(...cell);
      onInspect(inspect === k && e.pointerType !== "mouse" ? null : k);
      return;
    }
    bodyRef.current?.setPointerCapture?.(e.pointerId);
    if (e.pointerType === "touch") navigator.vibrate?.(8);
    setDragBoth({ a: cell, b: cell, add: !mine.has(key(...cell)) });
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const d = dragRef.current;
    if (!d) {
      if (mode === "all" && e.pointerType === "mouse") {
        const cell = cellAt(e.clientX, e.clientY);
        const k = cell ? key(...cell) : null;
        if (k && k !== inspect) onInspect(k);
      }
      return;
    }
    // Scroll the page a little when dragging near the top or bottom edge.
    if (e.clientY > window.innerHeight - 56) window.scrollBy(0, 14);
    else if (e.clientY < 56) window.scrollBy(0, -14);
    const cell = cellAt(e.clientX, e.clientY);
    if (cell && (cell[0] !== d.b[0] || cell[1] !== d.b[1])) setDragBoth({ ...d, b: cell });
  }

  // Keyboard: Enter/Space on a focused slot toggles it (pointer clicks are handled above).
  function onCellClick(e: React.MouseEvent, r: number, c: number) {
    if (e.detail !== 0) return;
    const k = key(r, c);
    if (mode === "all") return onInspect(k);
    const next = new Set(mine);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    onChange(next);
  }

  const cols = `44px repeat(${pageDates.length}, minmax(0, 1fr))`;
  const months = [...new Set(pageDates.map((d) => `${dayParts(d).month} ${d.slice(0, 4)}`))].join(" – ");

  return (
    <div className="stack" style={{ gap: 8 }}>
      {pages > 1 ? (
        <div className="row spread">
          <button type="button" className="btn icon-btn" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} aria-label="Previous week">
            <Icon name="chevronLeft" />
          </button>
          <span style={{ fontWeight: 700 }}>
            {formatDateRange(pageDates[0], pageDates[pageDates.length - 1])}
            <span className="muted tiny" style={{ fontWeight: 500 }}>
              {" "}
              · week {page + 1} of {pages}
            </span>
          </span>
          <button type="button" className="btn icon-btn" onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page === pages - 1} aria-label="Next week">
            <Icon name="chevronRight" />
          </button>
        </div>
      ) : (
        <span className="tiny muted" style={{ fontWeight: 600 }}>
          {months}
        </span>
      )}

      <div role="group" aria-label={mode === "me" ? "Your free times" : "Everyone's free times"}>
        <div className="grid-head" style={{ gridTemplateColumns: cols }}>
          <span />
          {pageDates.map((d) => {
            const p = dayParts(d);
            return (
              <span key={d} className="grid-day" aria-label={formatDay(d)}>
                <span className="dow">{p.dow}</span>
                <span className="num">{p.num}</span>
              </span>
            );
          })}
        </div>
        <div
          ref={bodyRef}
          className={`grid-body${drag ? " dragging" : ""}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={commit}
          onPointerCancel={commit}
          onPointerLeave={(e) => {
            if (mode === "all" && e.pointerType === "mouse" && !dragRef.current) onInspect(null);
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          {rows.map((m, r) => (
            <div key={m} className={`grid-row${r > 0 && m % 60 === 0 ? " hour" : ""}`} style={{ gridTemplateColumns: cols }}>
              <span className="grid-time">
                {m % 60 === 0 || r === 0 ? formatMinutes(m) : ""}
              </span>
              {pageDates.map((d, c) => {
                const k = slotKey(d, m);
                const on = mine.has(k);
                const free = counts.get(k)?.length ?? 0;
                let cls = "cell";
                let style: React.CSSProperties | undefined;
                let text = "";
                let label: string;
                if (mode === "me") {
                  if (drag && inRect(drag, r, c)) cls += drag.add ? " pv-add" : " pv-remove";
                  else if (on) cls += " on";
                  label = `${formatDay(d)}, ${formatMinutes(m)}: ${on ? "you're free" : "not free"}`;
                } else {
                  const level = free === 0 ? 0 : Math.min(6, Math.max(1, Math.round((free / Math.max(total, 1)) * 6)));
                  cls += ` heat h${level}`;
                  style = { background: `var(--heat-${level})`, color: level >= 5 ? "var(--heat-ink-high)" : "var(--heat-ink-low)" };
                  text = free ? String(free) : "";
                  if (on) cls += " mine-ring";
                  label = `${formatDay(d)}, ${formatMinutes(m)}: ${free} of ${total} free`;
                }
                if (highlight?.has(k)) cls += " pick";
                if (inspect === k && mode === "all") cls += " inspect";
                return (
                  <button
                    key={k}
                    type="button"
                    className={cls}
                    style={style}
                    data-r={r}
                    data-c={c}
                    aria-pressed={mode === "me" ? on : undefined}
                    aria-label={label}
                    onClick={(e) => onCellClick(e, r, c)}
                  >
                    {text}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
