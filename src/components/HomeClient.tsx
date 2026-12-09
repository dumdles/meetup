"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError, getIdentities, IDENTITIES_EVENT, saveIdentity, shake, useResetWhenHidden, type Identity } from "@/lib/client";
import { initials, type Member } from "@/lib/outing";
import { SaveGroupsCard, useAccount } from "./account";
import { PinField } from "./PinField";
import { Icon, TopBar } from "./ui";

/** A steady colour per group, picked from its link. */
function tint(slug: string) {
  let h = 0;
  for (const c of slug) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 8;
}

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
  const formRef = useRef<HTMLFormElement>(null);
  const { status } = useAccount();
  const resetWhenHidden = useResetWhenHidden(() => {
    setGroupName("");
    setPinOn(false);
    setPin("");
    setError("");
    setBusy(false);
  });

  useEffect(() => {
    const read = () => Object.values(getIdentities()).sort((a, b) => b.joinedAt - a.joinedAt);
    const all = read();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- this device's groups live in localStorage, read after hydration
    setGroups(all);
    setName((n) => n || all[0]?.memberName || "");
    // Joining, leaving, another tab, or the account sync can change the list.
    const onChange = () => setGroups(read());
    window.addEventListener(IDENTITIES_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(IDENTITIES_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (pinOn && pin.length !== 4) {
      shake(formRef.current);
      return setError("Your PIN needs 4 digits, or turn the PIN off.");
    }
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
      router.push(`/g/${res.group.slug}`, { transitionTypes: ["nav-forward"] });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
      shake(formRef.current);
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
            <div className="stack">
              <div className="skeleton" style={{ height: 40, width: "55%", borderRadius: 12 }} />
              <div className="skeleton" style={{ height: 84, borderRadius: 24 }} />
              <div className="skeleton" style={{ height: 84, borderRadius: 24 }} />
            </div>
          ) : hasGroups ? (
            <>
              <div className="stack" style={{ gap: 4 }}>
                <h1>Your groups</h1>
                <p className="muted">{status === "signed-in" ? "Saved to your account, on every device you sign in to." : "Groups you've joined on this device."}</p>
              </div>
              <div className="stack cards">
                {groups.map((g, i) => (
                  <Link key={g.slug} href={`/g/${g.slug}`} className="card group-card" style={{ ["--i" as string]: Math.min(i, 8) }} transitionTypes={["nav-forward"]}>
                    <span className="group-tile" style={{ background: `var(--av-${tint(g.slug)})` }} aria-hidden="true">
                      {initials(g.groupName)}
                    </span>
                    <div className="stack" style={{ gap: 2, minWidth: 0, flex: 1 }}>
                      <h2 style={{ overflowWrap: "anywhere", fontSize: 21 }}>{g.groupName}</h2>
                      <span className="small muted">You&apos;re {g.memberName}</span>
                    </div>
                    <span className="group-card-arrow">
                      <Icon name="chevronRight" />
                    </span>
                  </Link>
                ))}
              </div>
              <SaveGroupsCard count={groups.length} />
            </>
          ) : (
            <div className="stack fade-in" style={{ gap: 20 }}>
              <h1 style={{ fontSize: "clamp(36px, 7vw, 60px)" }}>Plan the hang, not the group chat.</h1>
              <p className="muted" style={{ fontSize: 18, maxWidth: 520 }}>
                Make a group, share the link, and everyone taps when they&apos;re free. Meetup finds the time that works. No account needed, just your name.
              </p>
              <ol className="stack stagger" style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {[
                  ["Make a group", "Give it a name and add yours."],
                  ["Share the link", "Friends join with just a nickname."],
                  ["Pick a time", "Everyone drags over their free slots. The best times rise to the top."],
                ].map(([t, d], i) => (
                  <li key={t} className="row" style={{ alignItems: "flex-start", ["--i" as string]: i + 1 }}>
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
          <form ref={formRef} className="card" onSubmit={create} style={{ gap: 18 }}>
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
              {busy && <span className="spinner" aria-hidden="true" />}
              {busy ? "Creating…" : "Create group"}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
