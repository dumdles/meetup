"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError, deviceTimeZone, getIdentity, shake, useResetWhenHidden, type Identity } from "@/lib/client";
import { addDays, dayParts, daysBetween, formatDateRange, formatDuration, formatMinutes, formatTimeRange, todayIn } from "@/lib/time";
import { DateRangePicker, InlineRangeCalendar, SelectField } from "./pickers";
import { BackLink, Icon, PageLoading, TopBar } from "./ui";

const WINDOWS = [
  { id: "morning", label: "Morning", start: 540, end: 720 },
  { id: "afternoon", label: "Afternoon", start: 720, end: 1080 },
  { id: "evening", label: "Evening", start: 1080, end: 1380 },
  { id: "allday", label: "All day", start: 540, end: 1380 },
] as const;

const DURATIONS = [60, 120, 180, 240];
const TIMES = Array.from({ length: 49 }, (_, i) => i * 30);
const START_OPTIONS = TIMES.slice(0, -1).map((t) => ({ value: t, label: formatMinutes(t) }));
const END_OPTIONS = TIMES.slice(1).map((t) => ({ value: t, label: t === 1440 ? "Midnight" : formatMinutes(t) }));

function weekend(today: string) {
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  if (dow === 0) return { start: today, end: today };
  const sat = addDays(today, 6 - dow);
  return { start: sat, end: addDays(sat, 1) };
}

export function NewOutingClient({ slug }: { slug: string }) {
  const router = useRouter();
  const [me, setMe] = useState<Identity | null | undefined>(undefined);
  const [tz, setTz] = useState("UTC");
  const [today, setToday] = useState("");
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [windowId, setWindowId] = useState<string>("evening");
  const [dayStart, setDayStart] = useState(1080);
  const [dayEnd, setDayEnd] = useState(1380);
  const [duration, setDuration] = useState(120);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const resetWhenHidden = useResetWhenHidden(() => {
    setTitle("");
    setNotes("");
    setStartDate("");
    setEndDate("");
    setWindowId("evening");
    setDayStart(1080);
    setDayEnd(1380);
    setDuration(120);
    setError("");
    setBusy(false);
  });

  useEffect(() => {
    const id = getIdentity(slug);
    if (!id) {
      router.replace(`/g/${slug}`);
      return;
    }
    const zone = deviceTimeZone();
    const t = todayIn(zone);
    /* eslint-disable react-hooks/set-state-in-effect -- defaults depend on this device's date and time zone */
    setMe(id);
    setTz(zone);
    setToday(t);
    // Keep a half-written draft's dates, unless they are now in the past.
    setStartDate((s) => (s && s >= t ? s : t));
    setEndDate((e) => (e && e >= t ? e : addDays(t, 6)));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [slug, router]);

  if (!me) return <PageLoading wide />;

  const windowLength = dayEnd - dayStart;
  const quickDates = [
    { label: "Next 7 days", start: today, end: addDays(today, 6) },
    { label: "Next 2 weeks", start: today, end: addDays(today, 13) },
    { label: "This weekend", ...weekend(today) },
  ];

  function setDates(s: string, e: string) {
    setStartDate(s);
    setEndDate(e);
  }

  function pickWindow(id: string) {
    setWindowId(id);
    const w = WINDOWS.find((x) => x.id === id);
    if (w) setTimes(w.start, w.end);
  }

  function setTimes(s: number, e: number) {
    setDayStart(s);
    setDayEnd(e);
    // If the outing no longer fits in the window, shorten it to the longest option that does.
    if (e > s && duration > e - s) {
      const fits = DURATIONS.filter((d) => d <= e - s);
      setDuration(fits.length ? fits[fits.length - 1] : e - s);
    }
  }

  function invalid(msg: string) {
    setError(msg);
    shake(formRef.current?.querySelector(".plan-aside") ?? null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!startDate || !endDate) return invalid("Please pick the dates.");
    if (endDate < startDate) return invalid("The last day must be on or after the first day.");
    if (daysBetween(startDate, endDate) >= 28) return invalid("Pick a range of 4 weeks or less.");
    if (dayEnd <= dayStart) return invalid("The end time must be after the start time.");
    setBusy(true);
    try {
      const res = await api<{ id: string }>(`/api/groups/${slug}/outings`, {
        method: "POST",
        token: me!.token,
        body: { title, notes, startDate, endDate, dayStart, dayEnd, duration, timezone: tz },
      });
      resetWhenHidden();
      router.push(`/g/${slug}/o/${res.id}`, { transitionTypes: ["nav-forward"] });
    } catch (err) {
      invalid(err instanceof ApiError ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  const days = startDate && endDate && endDate >= startDate ? daysBetween(startDate, endDate) + 1 : 0;

  return (
    <main className="page">
      <TopBar left={<BackLink href={`/g/${slug}`} label={`Back to ${me.groupName}`} />} />
      <div className="stack" style={{ gap: 4 }}>
        <h1>Plan an outing</h1>
        <p className="muted">For {me.groupName}. Friends will mark when they&apos;re free.</p>
      </div>

      <form ref={formRef} className="plan-grid" onSubmit={submit}>
        <div className="stack plan-fields" style={{ gap: 26 }}>
          <div className="field">
            <label htmlFor="title">What&apos;s the plan?</label>
            <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Hotpot dinner" maxLength={80} required autoFocus />
          </div>

          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="label" style={{ fontWeight: 600, marginBottom: 8 }}>
              Which days?
            </legend>
            <div className="choice-row">
              {quickDates.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  className="choice"
                  aria-pressed={startDate === q.start && endDate === q.end}
                  onClick={() => {
                    setStartDate(q.start);
                    setEndDate(q.end);
                  }}
                >
                  {q.label}
                </button>
              ))}
            </div>
            {/* Phones get a button that opens a calendar; wide screens get the calendar laid out flat. */}
            <div className="plan-dates-compact" style={{ marginTop: 6 }}>
              <DateRangePicker id="dates" start={startDate} end={endDate} min={today} onChange={setDates} />
            </div>
            <div className="plan-dates-wide" style={{ marginTop: 6 }}>
              <InlineRangeCalendar start={startDate} end={endDate} min={today} onChange={setDates} />
            </div>
          </fieldset>

          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="label" style={{ fontWeight: 600, marginBottom: 8 }}>
              What time of day?
            </legend>
            <div className="choice-row">
              {WINDOWS.map((w) => (
                <button key={w.id} type="button" className="choice" aria-pressed={windowId === w.id} onClick={() => pickWindow(w.id)}>
                  {w.label}
                </button>
              ))}
              <button type="button" className="choice" aria-pressed={windowId === "custom"} onClick={() => setWindowId("custom")}>
                Custom
              </button>
            </div>
            {windowId === "custom" ? (
              <div className="two-col fade-in" style={{ marginTop: 6 }}>
                <div className="field">
                  <label htmlFor="ds" className="small muted">
                    Earliest
                  </label>
                  <SelectField id="ds" icon="clock" value={dayStart} options={START_OPTIONS} onChange={(v) => setTimes(v, dayEnd)} />
                </div>
                <div className="field">
                  <label htmlFor="de" className="small muted">
                    Latest
                  </label>
                  <SelectField id="de" icon="clock" value={dayEnd} options={END_OPTIONS} onChange={(v) => setTimes(dayStart, v)} />
                </div>
              </div>
            ) : (
              <span className="small muted">
                Between {formatMinutes(dayStart)} and {dayEnd === 1440 ? "midnight" : formatMinutes(dayEnd)}
              </span>
            )}
          </fieldset>

          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="label" style={{ fontWeight: 600, marginBottom: 8 }}>
              How long?
            </legend>
            <div className="choice-row">
              {DURATIONS.map((d) => (
                <button key={d} type="button" className="choice" aria-pressed={duration === d} disabled={d > windowLength} onClick={() => setDuration(d)} style={d > windowLength ? { opacity: 0.45 } : undefined}>
                  {formatDuration(d)}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="notes">
              Notes <span className="muted small">(optional)</span>
            </label>
            <textarea id="notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Where, budget, anything friends should know" maxLength={500} />
          </div>
        </div>

        <aside className="plan-aside">
          <div className="plan-preview" aria-hidden="true">
            <span className="eyebrow">Preview</span>
            <h2 className={title.trim() ? "" : "muted"} style={{ overflowWrap: "anywhere" }}>
              {title.trim() || "Your outing"}
            </h2>
            <ul className="plan-facts">
              <li>
                <Icon name="calendar" size={18} />
                {days ? `${formatDateRange(startDate, endDate)} · ${days} ${days === 1 ? "day" : "days"}` : "Pick some days"}
              </li>
              <li>
                <Icon name="clock" size={18} />
                {dayEnd > dayStart ? formatTimeRange(dayStart, dayEnd) : "Pick a time"}
              </li>
              <li>
                <Icon name="users" size={18} />
                {formatDuration(duration)} together
              </li>
            </ul>
            <MiniGrid startDate={startDate} days={days} dayStart={dayStart} dayEnd={dayEnd} />
            <p className="tiny muted">Friends drag over a grid like this to mark when they&apos;re free. The best times rise to the top.</p>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn primary block" disabled={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}
            {busy ? "Creating…" : "Create outing"}
          </button>
        </aside>
      </form>
    </main>
  );
}

/** A small picture of the grid friends will fill in. Shows up to a week. */
function MiniGrid({ startDate, days, dayStart, dayEnd }: { startDate: string; days: number; dayStart: number; dayEnd: number }) {
  const cols = Math.min(days, 7);
  const rows = dayEnd > dayStart ? Math.min(Math.ceil((dayEnd - dayStart) / 60), 15) : 0;
  if (!cols || !rows) return <div className="mini-grid empty" />;
  const dates = Array.from({ length: cols }, (_, i) => addDays(startDate, i));
  return (
    <div className="mini-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {dates.map((d) => {
        const p = dayParts(d);
        return (
          <span key={d} className="mini-day">
            <span>{p.dow}</span>
            <strong>{p.num}</strong>
          </span>
        );
      })}
      {Array.from({ length: rows }).flatMap((_, r) =>
        dates.map((d, c) => <span key={`${d}-${r}`} className="mini-cell" style={{ ["--d" as string]: `${(r + c) * 18}ms` }} />),
      )}
      {days > 7 && <span className="mini-more tiny muted">+{days - 7} more days</span>}
    </div>
  );
}
