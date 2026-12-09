"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, getIdentity, removeIdentity, shareOrCopy, updateGroupName, type Identity } from "@/lib/client";
import type { GroupData, OutingSummary } from "@/lib/outing";
import { formatDateRange, formatDay, formatDuration, formatTimeRange, parseKey } from "@/lib/time";
import { JoinForm } from "./JoinForm";
import { AvatarStack, BackLink, ErrorState, Icon, PageLoading, TopBar } from "./ui";

export function GroupClient({ slug }: { slug: string }) {
  const [me, setMe] = useState<Identity | null | undefined>(undefined);
  const [data, setData] = useState<GroupData | null>(null);
  const [error, setError] = useState<{ title: string; message: string; retry: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<GroupData>(`/api/groups/${slug}`);
      setData(d);
      setError(null);
      updateGroupName(slug, d.group.name);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        setError({ title: "Group not found", message: "This link doesn't match any group. Check you copied the whole link.", retry: false });
      } else {
        setError({ title: "Couldn't load the group", message: e instanceof Error ? e.message : "Something went wrong.", retry: true });
      }
    }
  }, [slug]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- identity lives in localStorage, read after hydration
    setMe(getIdentity(slug));
    load();
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [slug, load]);

  if (error) return <ErrorState title={error.title} message={error.message} retry={error.retry ? load : undefined} />;
  if (!data || me === undefined) return <PageLoading />;

  // Not joined on this device yet (or the member was removed): show the invite screen.
  if (!me || !data.members.some((m) => m.id === me.memberId)) {
    return (
      <JoinForm
        slug={slug}
        groupName={data.group.name}
        members={data.members}
        onJoined={(id) => {
          setMe(id);
          load();
        }}
      />
    );
  }

  async function invite() {
    const url = `${window.location.origin}/g/${slug}`;
    const result = await shareOrCopy({ title: data!.group.name, text: `Join "${data!.group.name}" on Meetup so we can find a time:`, url });
    if (result === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  }

  function notMe() {
    if (!confirm(`Sign out of "${data!.group.name}" on this device? You can join again with the link.`)) return;
    removeIdentity(slug);
    setMe(null);
  }

  const order = (o: OutingSummary) => (o.finalStart ? 2 : o.responded.includes(me.memberId) ? 1 : 0);
  const outings = [...data.outings].sort((a, b) => order(a) - order(b));

  return (
    <main className="page">
      <TopBar left={<BackLink href="/" label="All your groups" />} />

      <div className="group-head">
        <div className="stack" style={{ gap: 12, minWidth: 0 }}>
          <h1 style={{ overflowWrap: "anywhere" }}>{data.group.name}</h1>
          <div className="row wrap">
            <AvatarStack members={data.members} meId={me.memberId} max={6} />
            <span className="small muted">
              {data.members.length} {data.members.length === 1 ? "person" : "people"} · you&apos;re {me.memberName}.{" "}
              <button type="button" className="btn ghost" style={{ minHeight: 0, padding: "2px 4px", fontSize: 14 }} onClick={notMe}>
                Not you?
              </button>
            </span>
          </div>
        </div>
        <div className="row wrap">
          <button type="button" className="btn small" onClick={invite}>
            <Icon name={copied ? "check" : "link"} size={18} />
            {copied ? "Link copied" : "Invite friends"}
          </button>
          <Link href={`/g/${slug}/new`} className="btn small primary">
            <Icon name="plus" size={18} />
            Plan an outing
          </Link>
        </div>
      </div>

      <h2 className="eyebrow" style={{ fontFamily: "inherit", marginTop: 8 }}>
        Outings
      </h2>

      {outings.length === 0 ? (
        <div className="card fade-in" style={{ alignItems: "flex-start" }}>
          <h2>No outings yet</h2>
          <p className="muted">Plan the first one. Pick some dates, and everyone marks when they&apos;re free.</p>
          <Link href={`/g/${slug}/new`} className="btn primary">
            <Icon name="plus" size={18} />
            Plan an outing
          </Link>
        </div>
      ) : (
        <div className="cards">
          {outings.map((o) => (
            <OutingCard key={o.id} o={o} slug={slug} meId={me.memberId} total={data.members.length} />
          ))}
        </div>
      )}
    </main>
  );
}

function OutingCard({ o, slug, meId, total }: { o: OutingSummary; slug: string; meId: string; total: number }) {
  const replied = o.responded.length;
  const waitingOnMe = !o.finalStart && !o.responded.includes(meId);
  const final = o.finalStart && o.finalEnd ? { s: parseKey(o.finalStart), e: parseKey(o.finalEnd) } : null;
  return (
    <Link href={`/g/${slug}/o/${o.id}`} className={`card fade-in${waitingOnMe ? " attention" : ""}`} style={{ gap: 10 }}>
      <div className="row spread" style={{ alignItems: "flex-start" }}>
        <h2 style={{ fontSize: 21, overflowWrap: "anywhere" }}>{o.title}</h2>
        {final ? (
          <span className="chip mint">Locked in</span>
        ) : waitingOnMe ? (
          <span className="chip peach">Waiting on you</span>
        ) : replied >= total ? (
          <span className="chip grape">Everyone replied</span>
        ) : null}
      </div>
      {final ? (
        <div className="row small" style={{ gap: 8 }}>
          <span style={{ color: "var(--mint-ink)", display: "flex" }}>
            <Icon name="calendar" size={18} />
          </span>
          <strong>
            {formatDay(final.s.date)}, {formatTimeRange(final.s.minutes, final.e.minutes)}
          </strong>
        </div>
      ) : (
        <>
          <span className="small muted">
            {formatDateRange(o.startDate, o.endDate)} · {formatTimeRange(o.dayStart, o.dayEnd)} · {formatDuration(o.duration)}
          </span>
          <div className="row" style={{ gap: 10 }}>
            <div className="progress" aria-hidden="true">
              <span style={{ width: `${Math.round((replied / Math.max(total, 1)) * 100)}%` }} />
            </div>
            <span className="tiny" style={{ fontWeight: 600 }}>
              {replied} of {total} replied
            </span>
          </div>
        </>
      )}
    </Link>
  );
}
