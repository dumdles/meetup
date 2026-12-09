"use client";
// Date range and time pickers, built on Radix UI (the same building blocks as
// shadcn/ui) and DayPicker. Styled in globals.css so they follow light/dark mode.
import { DayPicker, type DateRange } from "@daypicker/react";
import "@daypicker/react/style.css";
import { Popover, Select } from "radix-ui";
import { useState } from "react";
import { useCloseOnHide } from "@/lib/client";
import { addDays, daysBetween, formatDay } from "@/lib/time";
import { Icon } from "./ui";

function toDate(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function toStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function rangeLabel(start: string, end: string) {
  if (!start) return "Pick dates";
  if (start === end) return formatDay(start);
  const days = daysBetween(start, end) + 1;
  return `${formatDay(start)} – ${formatDay(end)} · ${days} days`;
}

/** A button showing the chosen dates that opens a calendar to pick a range. */
export function DateRangePicker({
  id,
  start,
  end,
  min,
  maxDays = 28,
  onChange,
}: {
  id?: string;
  start: string;
  end: string;
  min: string;
  maxDays?: number;
  onChange: (start: string, end: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>();
  useCloseOnHide(setOpen);

  function openChange(next: boolean) {
    if (next) setDraft(start ? { from: toDate(start), to: toDate(end) } : undefined);
    setOpen(next);
  }

  function done() {
    if (draft?.from) {
      const from = toStr(draft.from);
      onChange(from, draft.to ? toStr(draft.to) : from);
    }
    setOpen(false);
  }

  const from = draft?.from ? toStr(draft.from) : "";
  const to = draft?.to ? toStr(draft.to) : from;
  const lastAllowed = from ? addDays(from, maxDays - 1) : "";

  return (
    <Popover.Root open={open} onOpenChange={openChange}>
      <Popover.Trigger asChild>
        <button id={id} type="button" className="input picker-trigger">
          <Icon name="calendar" size={20} />
          <span className="picker-value">{rangeLabel(start, end)}</span>
          <Icon name="chevronDown" size={18} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="pop date-pop" align="start" sideOffset={8} collisionPadding={12}>
          <DayPicker
            mode="range"
            selected={draft}
            onSelect={setDraft}
            resetOnSelect
            max={maxDays}
            weekStartsOn={1}
            showOutsideDays
            fixedWeeks
            defaultMonth={start ? toDate(start) : toDate(min)}
            startMonth={toDate(min)}
            disabled={[{ before: toDate(min) }, ...(from && !draft?.to ? [{ after: toDate(lastAllowed) }] : [])]}
          />
          <div className="date-pop-foot">
            <span className="small" style={{ fontWeight: 600 }}>
              {from ? (draft?.to ? rangeLabel(from, to) : `${formatDay(from)} – pick an end day`) : "Tap a start day"}
            </span>
            <button type="button" className="btn primary small" onClick={done} disabled={!from}>
              Done
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/**
 * The same range picker, laid out flat on the page (used on wide screens).
 * Tap a start day, then an end day. Changes apply straight away.
 */
export function InlineRangeCalendar({
  start,
  end,
  min,
  maxDays = 28,
  months = 2,
  onChange,
}: {
  start: string;
  end: string;
  min: string;
  maxDays?: number;
  months?: number;
  onChange: (start: string, end: string) => void;
}) {
  // After the first tap the range is one day long; the next tap sets the end.
  const [anchor, setAnchor] = useState<string | null>(null);
  const picking = anchor !== null && start === anchor && end === anchor;
  const lastAllowed = picking ? addDays(anchor, maxDays - 1) : "";

  function tap(day: Date) {
    const d = toStr(day);
    if (picking && d >= anchor) {
      onChange(anchor, d);
      setAnchor(null);
    } else {
      onChange(d, d);
      setAnchor(d);
    }
  }

  return (
    <div className="date-pop date-inline">
      <DayPicker
        mode="range"
        selected={start ? { from: toDate(start), to: picking ? undefined : toDate(end) } : undefined}
        onSelect={(_, day) => tap(day)}
        numberOfMonths={months}
        weekStartsOn={1}
        showOutsideDays={months === 1}
        fixedWeeks
        defaultMonth={start ? toDate(start) : toDate(min)}
        startMonth={toDate(min)}
        disabled={[{ before: toDate(min) }, ...(picking ? [{ after: toDate(lastAllowed) }] : [])]}
      />
      <p className="small date-inline-foot" aria-live="polite">
        {picking ? (
          <>
            <strong>{formatDay(start)}</strong> – now tap the last day, or keep just this one.
          </>
        ) : start ? (
          <>
            <strong>{rangeLabel(start, end)}</strong>. Tap a day to start over.
          </>
        ) : (
          "Tap a start day."
        )}
      </p>
    </div>
  );
}

/** A dropdown list, e.g. for picking a time. */
export function SelectField<T extends string | number>({
  id,
  value,
  options,
  onChange,
  icon,
}: {
  id?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  icon?: "clock";
}) {
  const [open, setOpen] = useState(false);
  useCloseOnHide(setOpen);
  return (
    <Select.Root
      open={open}
      onOpenChange={setOpen}
      value={String(value)}
      onValueChange={(v) => {
        const match = options.find((o) => String(o.value) === v);
        if (match) onChange(match.value);
      }}
    >
      <Select.Trigger id={id} className="input picker-trigger">
        {icon && <Icon name={icon} size={20} />}
        <span className="picker-value">
          <Select.Value />
        </span>
        <Select.Icon asChild>
          <span style={{ display: "flex" }}>
            <Icon name="chevronDown" size={18} />
          </span>
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="pop select-pop" position="popper" sideOffset={6} collisionPadding={12}>
          <Select.ScrollUpButton className="select-scroll">
            <Icon name="chevronUp" size={16} />
          </Select.ScrollUpButton>
          <Select.Viewport className="select-viewport">
            {options.map((o) => (
              <Select.Item key={String(o.value)} value={String(o.value)} className="select-item">
                <Select.ItemText>{o.label}</Select.ItemText>
                <Select.ItemIndicator className="select-check">
                  <Icon name="check" size={16} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
          <Select.ScrollDownButton className="select-scroll">
            <Icon name="chevronDown" size={16} />
          </Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
