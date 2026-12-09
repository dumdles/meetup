"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError, deviceTimeZone, getIdentity, type Identity } from "@/lib/client";
import { addDays, daysBetween, formatDuration, formatMinutes, todayIn } from "@/lib/time";
import { BackLink, PageLoading, TopBar } from "./ui";

const WINDOWS = [
  { id: "morning", label: "Morning", start: 540, end: 720 },
  { id: "afternoon", label: "Afternoon", start: 720, end: 1080 },
  { id: "evening", label: "Evening", start: 1080, end: 1380 },
  { id: "allday", label: "All day", start: 540, end: 1380 },
] as const;

const DURATIONS = [60, 120, 180, 240];
const TIMES = Array.from({ length: 49 }, (_, i) => i * 30);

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
    setStartDate(t);
    setEndDate(addDays(t, 6));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [slug, router]);

  if (!me) return <PageLoading />;

  const windowLength = dayEnd - dayStart;
  const quickDates = [
    { label: "Next 7 days", start: today, end: addDays(today, 6) },
    { label: "Next 2 weeks", start: today, end: addDays(today, 13) },
    { label: "This weekend", ...weekend(today) },
  ];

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

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!startDate || !endDate) return setError("Please pick the dates.");
    if (endDate < startDate) return setError("The last day must be on or after the first day.");
    if (daysBetween(startDate, endDate) >= 28) return setError("Pick a range of 4 weeks or less.");
    if (dayEnd <= dayStart) return setError("The end time must be after the start time.");
    setBusy(true);
    try {
      const res = await api<{ id: string }>(`/api/groups/${slug}/outings`, {
        method: "POST",
        token: me!.token,
        body: { title, notes, startDate, endDate, dayStart, dayEnd, duration, timezone: tz },
      });
      router.push(`/g/${slug}/o/${res.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <main className="page narrow">
      <TopBar left={<BackLink href={`/g/${slug}`} label={`Back to ${me.groupName}`} />} />
      <div className="stack" style={{ gap: 4 }}>
        <h1>Plan an outing</h1>
        <p className="muted">For {me.groupName}. Friends will mark when they&apos;re free.</p>
      </div>

      <form className="stack" onSubmit={submit} style={{ gap: 22 }}>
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
          <div className="two-col" style={{ marginTop: 6 }}>
            <div className="field">
              <label htmlFor="from" className="small muted">
                From
              </label>
              <input
                id="from"
                type="date"
                className="input"
                value={startDate}
                min={today}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (endDate < e.target.value) setEndDate(e.target.value);
                }}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="to" className="small muted">
                To
              </label>
              <input id="to" type="date" className="input" value={endDate} min={startDate} max={startDate ? addDays(startDate, 27) : undefined} onChange={(e) => setEndDate(e.target.value)} required />
            </div>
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
                <select id="ds" className="input" value={dayStart} onChange={(e) => setTimes(Number(e.target.value), dayEnd)}>
                  {TIMES.slice(0, -1).map((t) => (
                    <option key={t} value={t}>
                      {formatMinutes(t)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="de" className="small muted">
                  Latest
                </label>
                <select id="de" className="input" value={dayEnd} onChange={(e) => setTimes(dayStart, Number(e.target.value))}>
                  {TIMES.slice(1).map((t) => (
                    <option key={t} value={t}>
                      {t === 1440 ? "Midnight" : formatMinutes(t)}
                    </option>
                  ))}
                </select>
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

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn primary block" disabled={busy}>
          {busy ? "Creating…" : "Create outing"}
        </button>
      </form>
    </main>
  );
}
