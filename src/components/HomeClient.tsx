"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError, getIdentities, saveIdentity, useResetWhenHidden, type Identity } from "@/lib/client";
import type { Member } from "@/lib/outing";
import { PinField } from "./PinField";
import { Icon, TopBar } from "./ui";

type Created = { group: { slug: string; name: string }; member: Member; token: string };

export function HomeClient() {
  const router = useRouter();
  const [groups, setGroups] = useState<Identity[] | null>(null);
  const [groupName, setGroupName] = useState("");
  const [name, setName] = useState("");
  const [pinOn, setPinOn] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const resetWhenHidden = useResetWhenHidden(() => {
    setGroupName("");
    setPinOn(false);
    setPin("");
    setError("");
    setBusy(false);
  });

  useEffect(() => {
    const all = Object.values(getIdentities()).sort((a, b) => b.joinedAt - a.joinedAt);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- this device's groups live in localStorage, read after hydration
    setGroups(all);
    if (all[0]) setName(all[0].memberName);
  }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (pinOn && pin.length !== 4) return setError("Your PIN needs 4 digits, or turn the PIN off.");
    setBusy(true);
    try {
      const res = await api<Created>("/api/groups", { method: "POST", body: { groupName, name, pin: pinOn ? pin : undefined } });
      saveIdentity({
        slug: res.group.slug,
        groupName: res.group.name,
        memberId: res.member.id,
        memberName: res.member.name,
        token: res.token,
        joinedAt: Date.now(),
      });
      resetWhenHidden();
      router.push(`/g/${res.group.slug}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  const hasGroups = !!groups && groups.length > 0;

  return (
    <main className="page">
      <TopBar />
      <div className="home-grid">
        <section className="stack" style={{ gap: 20 }}>
          {groups === null ? (
            <div className="skeleton" style={{ height: 200 }} />
          ) : hasGroups ? (
            <>
              <div className="stack" style={{ gap: 4 }}>
                <h1>Your groups</h1>
                <p className="muted">Groups you&apos;ve joined on this device.</p>
              </div>
              <div className="stack">
                {groups.map((g) => (
                  <Link key={g.slug} href={`/g/${g.slug}`} className="card fade-in" style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                    <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                      <h2 style={{ overflowWrap: "anywhere" }}>{g.groupName}</h2>
                      <span className="small muted">You&apos;re {g.memberName}</span>
                    </div>
                    <Icon name="chevronRight" />
                  </Link>
                ))}
              </div>
            </>
          ) : (
            <div className="stack fade-in" style={{ gap: 20 }}>
              <h1 style={{ fontSize: "clamp(36px, 7vw, 60px)" }}>Plan the hang, not the group chat.</h1>
              <p className="muted" style={{ fontSize: 18, maxWidth: 520 }}>
                Make a group, share the link, and everyone taps when they&apos;re free. Meetup finds the time that works. No accounts, just your name.
              </p>
              <ol className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {[
                  ["Make a group", "Give it a name and add yours."],
                  ["Share the link", "Friends join with just a nickname."],
                  ["Pick a time", "Everyone drags over their free slots. The best times rise to the top."],
                ].map(([t, d], i) => (
                  <li key={t} className="row" style={{ alignItems: "flex-start" }}>
                    <span className="date-tile top" style={{ width: 40, height: 40, borderRadius: 12 }}>
                      <span className="num" style={{ fontSize: 18 }}>
                        {i + 1}
                      </span>
                    </span>
                    <span className="stack" style={{ gap: 0 }}>
                      <strong>{t}</strong>
                      <span className="muted small">{d}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>

        <section>
          <form className="card" onSubmit={create} style={{ gap: 18 }}>
            <h2>{hasGroups ? "Start a new group" : "Start a group"}</h2>
            <div className="field">
              <label htmlFor="group-name">Group name</label>
              <input id="group-name" className="input" value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="e.g. Uni Kakis" maxLength={60} required />
            </div>
            <div className="field">
              <label htmlFor="your-name">Your name or nickname</label>
              <input id="your-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="What friends call you" maxLength={40} autoComplete="nickname" required />
            </div>
            <PinField on={pinOn} setOn={setPinOn} pin={pin} setPin={setPin} />
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn primary block" disabled={busy}>
              {busy ? "Creating…" : "Create group"}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
