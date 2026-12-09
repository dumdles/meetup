"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError, deviceTimeZone, getIdentity, shareOrCopy, type Identity } from "@/lib/client";
import { bestWindows, joinNames, slotCounts, type Member, type OutingData, type Window } from "@/lib/outing";
import { SLOT_MINUTES, dayParts, formatDateRange, formatDay, formatDuration, formatMinutes, formatTimeRange, parseKey, shortZoneName, slotKey, zonedToUtc } from "@/lib/time";
import { confetti } from "@/lib/confetti";
import { AvailabilityGrid } from "./AvailabilityGrid";
import { useConfirm, useToast } from "./overlays";
import { Avatar, BackLink, ErrorState, Icon, PageLoading, TopBar } from "./ui";

type SaveState = "idle" | "saving" | "saved" | "error";

export function OutingClient({ slug, id }: { slug: string; id: string }) {
  const router = useRouter();
  const [me, setMe] = useState<Identity | null>(null);
  const [data, setData] = useState<OutingData | null>(null);
  const [error, setError] = useState<{ title: string; message: string; retry: boolean } | null>(null);
  const [mine, setMine] = useState<Set<string>>(new Set());
  const [replied, setReplied] = useState(false);
  const [mode, setMode] = useState<"me" | "all">("me");
  const [save, setSave] = useState<SaveState>("idle");
  const [picked, setPicked] = useState(0);
  const [inspect, setInspect] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [coarse, setCoarse] = useState(false);
  const loaded = useRef(false);
  const pending = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mineRef = useRef(mine);
  const bestRef = useRef<HTMLDivElement>(null);
  // The locked-in time we last saw, to celebrate the moment it gets locked.
  const lastFinal = useRef<string | null | undefined>(undefined);
  const confirm = useConfirm();
  const toast = useToast();

  const load = useCallback(
    async (who: Identity) => {
      try {
        const d = await api<OutingData>(`/api/outings/${id}`);
        if (d.group.slug !== slug) throw new ApiError(404, "Not found", {});
        setData(d);
        setError(null);
        if (lastFinal.current === null && d.outing.finalStart) confetti();
        lastFinal.current = d.outing.finalStart;
        // Take my own slots from the server only on first load, or when nothing is waiting to save.
        if (!loaded.current || !pending.current) {
          const own = d.availability[who.memberId];
          if (!loaded.current) setMode(own ? "all" : "me");
          setReplied(!!own);
          const s = new Set(own ?? []);
          mineRef.current = s;
          setMine(s);
        }
        loaded.current = true;
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) {
          setError({ title: "Outing not found", message: "It may have been deleted, or the link is incomplete.", retry: false });
        } else if (!loaded.current) {
          setError({ title: "Couldn't load this outing", message: e instanceof Error ? e.message : "Something went wrong.", retry: true });
        }
      }
    },
    [id, slug],
  );

  useEffect(() => {
    const who = getIdentity(slug);
    if (!who) {
      router.replace(`/g/${slug}`);
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- identity lives in localStorage, read after hydration
    setMe(who);
    setCoarse(navigator.maxTouchPoints > 0);
    load(who);
    // Keep everyone's picks fresh while the page is open.
    const tick = () => document.visibilityState === "visible" && load(who);
    const timer = setInterval(tick, 12000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, [slug, router, load]);

  const persist = useCallback(async () => {
    if (!me) return;
    setSave("saving");
    const sending = mineRef.current;
    try {
      await api(`/api/outings/${id}/availability`, { method: "PUT", token: me.token, body: { slots: [...sending] } });
      if (mineRef.current === sending) {
        pending.current = false;
        setSave("saved");
      }
      setReplied(true);
      setData((d) => (d ? { ...d, availability: { ...d.availability, [me.memberId]: [...sending] } } : d));
    } catch (e) {
      setSave("error");
      setNotice(e instanceof ApiError ? e.message : "Couldn't save.");
    }
  }, [id, me]);

  function changeMine(next: Set<string>) {
    mineRef.current = next;
    pending.current = true;
    setMine(next);
    setSave("saving");
    setNotice("");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(persist, 600);
  }

  // Everyone's availability, with my unsaved changes mixed in.
  const merged = useMemo(() => {
    if (!data || !me) return {};
    const a = { ...data.availability };
    if (replied || mine.size) a[me.memberId] = [...mine];
    return a;
  }, [data, me, mine, replied]);
  const counts = useMemo(() => slotCounts(merged), [merged]);
  const windows = useMemo(() => (data ? bestWindows(data.outing, merged, 3) : []), [data, merged]);

  if (error) return <ErrorState title={error.title} message={error.message} retry={error.retry && me ? () => load(me) : undefined} />;
  if (!data || !me) return <PageLoading wide />;

  const { outing, members } = data;
  const byId = new Map(members.map((m) => [m.id, m]));
  const nameOf = (mid: string) => (mid === me.memberId ? "You" : (byId.get(mid)?.name ?? "Someone"));
  const respondedIds = Object.keys(merged);
  const waiting = members.filter((m) => !respondedIds.includes(m.id));
  const sel: Window | undefined = windows[Math.min(picked, windows.length - 1)];
  const highlight = new Set<string>();
  if (sel && !outing.finalStart) for (let t = sel.start; t < sel.end; t += SLOT_MINUTES) highlight.add(slotKey(sel.date, t));
  const tzNote = outing.timezone !== deviceTimeZone() ? `Times are in ${shortZoneName(outing.timezone)}` : null;
  const url = typeof window !== "undefined" ? `${window.location.origin}/g/${slug}/o/${outing.id}` : "";

  async function lock(w: Window) {
    setBusy(true);
    try {
      await api(`/api/outings/${id}/lock`, { method: "POST", token: me!.token, body: { start: slotKey(w.date, w.start), end: slotKey(w.date, w.end) } });
      await load(me!);
      toast("Locked in. Time to tell the group!", { tone: "success" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Couldn't lock it in.", { tone: "error" });
    }
    setBusy(false);
  }

  async function unlock() {
    const ok = await confirm({
      title: "Change the time?",
      message: "The group goes back to picking. Everyone's free times stay as they are.",
      confirmLabel: "Change it",
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api(`/api/outings/${id}/lock`, { method: "DELETE", token: me!.token });
      await load(me!);
      toast("Back to picking");
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Couldn't change it.", { tone: "error" });
    }
    setBusy(false);
  }

  async function remove() {
    const ok = await confirm({
      title: `Delete ${outing.title}?`,
      message: "This deletes the outing and everyone's free times. You can't undo this.",
      confirmLabel: "Delete outing",
      danger: true,
    });
    if (!ok) return;
    try {
      await api(`/api/outings/${id}`, { method: "DELETE", token: me!.token });
      router.push(`/g/${slug}`, { transitionTypes: ["nav-back"] });
      toast(`${outing.title} was deleted`, { icon: "trash" });
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Couldn't delete it.", { tone: "error" });
    }
  }

  async function share(text: string) {
    const r = await shareOrCopy({ title: outing.title, text, url });
    if (r === "copied") toast("Link copied. Paste it in your group chat.", { tone: "success" });
    else if (r === "failed") toast("Couldn't copy the link", { tone: "error" });
  }

  function done() {
    setMode("all");
    bestRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const final = outing.finalStart && outing.finalEnd ? { s: parseKey(outing.finalStart), e: parseKey(outing.finalEnd) } : null;
  const inspectInfo = inspect && mode === "all" ? describeSlot(inspect, counts.get(inspect) ?? [], respondedIds, nameOf) : null;

  return (
    <main className="page">
      <TopBar left={<BackLink href={`/g/${slug}`} label={`Back to ${data.group.name}`} />} />

      <div className="stack" style={{ gap: 6 }}>
        <h1 style={{ overflowWrap: "anywhere" }}>{outing.title}</h1>
        <p className="muted small">
          {data.group.name} · {formatDateRange(outing.startDate, outing.endDate)} · {formatTimeRange(outing.dayStart, outing.dayEnd)} · {formatDuration(outing.duration)}
          {tzNote && ` · ${tzNote}`}
        </p>
        {outing.notes && <p style={{ whiteSpace: "pre-line", maxWidth: 640 }}>{outing.notes}</p>}
      </div>

      {notice && (
        <p className="chip grape fade-in" role="status" style={{ alignSelf: "flex-start", whiteSpace: "normal" }}>
          {notice}
        </p>
      )}

      <div className="outing-layout">
        <div className="stack" style={{ gap: 14, minWidth: 0 }}>
          {final && <LockedCard outing={outing} final={final} lockedBy={outing.lockedBy ? (outing.lockedBy === me.memberId ? "you" : nameOf(outing.lockedBy)) : null} slug={slug} share={share} unlock={unlock} busy={busy} />}

          <div className="card grid-card">
            <div className="row spread wrap" style={{ gap: 10 }}>
              <div className="segmented" style={{ flex: "1 1 220px", maxWidth: 360 }}>
                <button type="button" aria-pressed={mode === "me"} onClick={() => setMode("me")}>
                  My times
                </button>
                <button type="button" aria-pressed={mode === "all"} onClick={() => setMode("all")}>
                  Everyone
                </button>
              </div>
              <SaveStatus state={save} retry={persist} />
            </div>
            <p className="small muted">
              {mode === "me"
                ? `Drag across the times you're free, or tap a slot to switch it on or off.${coarse && (outing.dayEnd - outing.dayStart) / SLOT_MINUTES > 12 ? " To scroll, swipe on the times on the left." : ""}`
                : "Darker means more people are free. Tap or point at a slot to see who. Your picks have a peach outline."}
            </p>
            <AvailabilityGrid
              outing={outing}
              mode={mode}
              mine={mine}
              onChange={changeMine}
              counts={counts}
              total={members.length}
              highlight={highlight}
              inspect={inspect}
              onInspect={setInspect}
            />
            {mode === "all" ? (
              <div className="stack" style={{ gap: 8 }}>
                <div className="legend" aria-hidden="true">
                  <span>0</span>
                  <span className="bar">
                    {[0, 1, 2, 3, 4, 5, 6].map((l) => (
                      <span key={l} style={{ background: `var(--heat-${l})` }} />
                    ))}
                  </span>
                  <span>all {members.length} free</span>
                </div>
                <p className="small" aria-live="polite" style={{ minHeight: 42 }}>
                  {inspectInfo ?? <span className="muted">Tap or point at a slot to see who&apos;s free.</span>}
                </p>
              </div>
            ) : (
              <div className="row wrap" style={{ gap: 10 }}>
                <button type="button" className="btn primary" style={{ flex: "1 1 200px" }} onClick={done}>
                  {mine.size ? `Done · ${mine.size} slot${mine.size === 1 ? "" : "s"}` : "Done"}
                </button>
                {mine.size === 0 && !replied && (
                  <button type="button" className="btn" style={{ flex: "1 1 200px" }} onClick={() => changeMine(new Set())}>
                    I can&apos;t make any of these
                  </button>
                )}
                {mine.size > 0 && (
                  <button type="button" className="btn ghost" onClick={() => changeMine(new Set())}>
                    Clear all
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <aside className="outing-side stack" style={{ gap: 14 }} ref={bestRef}>
          {!final && (
            <div className="card" style={{ gap: 12 }}>
              <div className="row spread">
                <h2>Best times</h2>
                <span className="tiny muted">
                  {respondedIds.length} of {members.length} replied
                </span>
              </div>
              {windows.length === 0 ? (
                <p className="muted small">Once people mark when they&apos;re free, the best options show up here.</p>
              ) : (
                <>
                  <div className="stack" style={{ gap: 8 }}>
                    {windows.map((w, i) => (
                      <button key={`${w.date}-${w.start}`} type="button" className="option" aria-pressed={i === picked} onClick={() => setPicked(i)}>
                        <span className={`date-tile${i === 0 ? " top" : ""}`}>
                          <span className="dow">{dayParts(w.date).dow}</span>
                          <span className="num">{dayParts(w.date).num}</span>
                        </span>
                        <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                          <span className="row" style={{ gap: 8 }}>
                            <strong>{formatTimeRange(w.start, w.end)}</strong>
                            {i === 0 && <span className="chip grape" style={{ padding: "2px 8px", fontSize: 11 }}>Top pick</span>}
                          </span>
                          <span className="tiny muted">{whoLine(w, respondedIds.length, nameOf)}</span>
                        </span>
                        <span className="radio" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                  {sel && (
                    <button type="button" className="btn primary block" onClick={() => lock(sel)} disabled={busy}>
                      {busy ? "Locking in…" : `Lock in ${formatDay(sel.date)}`}
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {waiting.length > 0 && (
            <div className="nudge">
              <span className="avatar-stack">
                {waiting.slice(0, 3).map((m) => (
                  <Avatar key={m.id} member={m} me={m.id === me.memberId} pending size={36} />
                ))}
              </span>
              <span className="stack" style={{ gap: 0, flex: 1, minWidth: 0 }}>
                <strong className="small">Still waiting on {joinNames(waiting.map((m) => (m.id === me.memberId ? "you" : m.name)))}</strong>
                <span className="tiny" style={{ color: "var(--peach-ink)" }}>
                  Send them a nudge
                </span>
              </span>
              <button type="button" className="btn small" onClick={() => share(`Hey! Mark when you're free for "${outing.title}":`)}>
                Nudge
              </button>
            </div>
          )}

          <div className="card" style={{ gap: 10 }}>
            <h2 className="eyebrow" style={{ fontFamily: "inherit" }}>
              Who&apos;s replied
            </h2>
            <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0, gap: 8 }}>
              {members.map((m) => (
                <MemberRow key={m.id} m={m} me={m.id === me.memberId} replied={respondedIds.includes(m.id)} />
              ))}
            </ul>
          </div>

          {(!outing.createdBy || outing.createdBy === me.memberId) && (
            <button type="button" className="btn ghost danger" onClick={remove} style={{ alignSelf: "flex-start" }}>
              <Icon name="trash" size={18} />
              Delete outing
            </button>
          )}
        </aside>
      </div>
    </main>
  );
}

function whoLine(w: Window, responded: number, nameOf: (id: string) => string) {
  if (w.cant.length === 0) return responded === 1 ? "Only 1 reply so far" : `All ${responded} who replied are free`;
  return `${w.free.length} of ${responded} free · ${joinNames(w.cant.map(nameOf))} can't`;
}

function describeSlot(key: string, free: string[], responded: string[], nameOf: (id: string) => string) {
  const { date, minutes } = parseKey(key);
  const busy = responded.filter((id) => !free.includes(id));
  return (
    <>
      <strong>
        {formatDay(date)}, {formatMinutes(minutes)}
      </strong>
      {" · "}
      {free.length ? `Free: ${joinNames(free.map(nameOf))}` : "Nobody is free"}
      {busy.length > 0 && <span className="muted">{` · Busy: ${joinNames(busy.map(nameOf))}`}</span>}
    </>
  );
}

function SaveStatus({ state, retry }: { state: SaveState; retry: () => void }) {
  if (state === "idle") return null;
  if (state === "error")
    return (
      <span className="save-status err" role="status">
        Not saved.{" "}
        <button type="button" className="btn ghost" style={{ minHeight: 0, padding: "2px 6px", fontSize: 13 }} onClick={retry}>
          Retry
        </button>
      </span>
    );
  return (
    <span className={`save-status${state === "saved" ? " ok" : ""}`} role="status">
      {state === "saved" && <Icon name="check" size={16} />}
      {state === "saving" ? "Saving…" : "Saved"}
    </span>
  );
}

function MemberRow({ m, me, replied }: { m: Member; me: boolean; replied: boolean }) {
  return (
    <li className="row" style={{ gap: 10 }}>
      <Avatar member={m} me={me} pending={!replied} size={32} />
      <span style={{ flex: 1, fontWeight: 500 }}>{me ? `${m.name} (you)` : m.name}</span>
      {replied ? <span className="chip mint">Replied</span> : <span className="chip peach">Waiting</span>}
    </li>
  );
}

function LockedCard({
  outing,
  final,
  lockedBy,
  share,
  unlock,
  busy,
}: {
  outing: OutingData["outing"];
  final: { s: { date: string; minutes: number }; e: { date: string; minutes: number } };
  lockedBy: string | null;
  slug: string;
  share: (text: string) => void;
  unlock: () => void;
  busy: boolean;
}) {
  const when = `${formatDay(final.s.date)}, ${formatTimeRange(final.s.minutes, final.e.minutes)}`;
  const start = zonedToUtc(final.s.date, final.s.minutes, outing.timezone);
  const end = zonedToUtc(final.e.date, final.e.minutes, outing.timezone);
  const g = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const google = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(outing.title)}&dates=${g(start)}/${g(end)}&details=${encodeURIComponent(outing.notes ?? "")}`;
  return (
    <div className="locked-card fade-in">
      <span className="check">
        <span style={{ color: "#fff", display: "flex" }}>
          <Icon name="check" size={26} stroke={3} />
        </span>
      </span>
      <h2 style={{ fontSize: 32 }}>It&apos;s on!</h2>
      <p style={{ fontSize: 18 }}>
        <strong>{when}</strong>
      </p>
      {lockedBy && (
        <p className="small" style={{ color: "var(--mint-ink)", fontWeight: 600 }}>
          Locked in by {lockedBy}
        </p>
      )}
      <div className="cards" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 210px), 1fr))", gap: 10 }}>
        <a className="btn" href={google} target="_blank" rel="noopener noreferrer">
          <Icon name="calendar" size={18} />
          Google Calendar
        </a>
        <a className="btn" href={`/api/outings/${outing.id}/calendar`} download>
          <Icon name="download" size={18} />
          Apple / Outlook
        </a>
        <button type="button" className="btn primary" onClick={() => share(`It's on! ${outing.title}, ${when}. Add it to your calendar:`)}>
          <Icon name="share" size={18} />
          Share with the group
        </button>
        <button type="button" className="btn ghost" onClick={unlock} disabled={busy}>
          Change the time
        </button>
      </div>
    </div>
  );
}
