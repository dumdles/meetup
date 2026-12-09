"use client";
import { useState, type FormEvent } from "react";
import { api, ApiError, saveIdentity, type Identity } from "@/lib/client";
import { joinNames, type Member } from "@/lib/outing";
import { PinField } from "./PinField";
import { AvatarStack, TopBar } from "./ui";

type Joined = { group: { slug: string; name: string }; member: Member; token: string };

/** The "You're invited" screen someone sees when they open a group link for the first time. */
export function JoinForm({ slug, groupName, members, onJoined }: { slug: string; groupName: string; members: Member[]; onJoined: (id: Identity) => void }) {
  const [name, setName] = useState("");
  const [pinOn, setPinOn] = useState(false);
  const [pin, setPin] = useState("");
  const [claim, setClaim] = useState<{ name: string; hasPin: boolean } | null>(null);
  const [claimPin, setClaimPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const res = await api<Joined>(`/api/groups/${slug}/members`, { method: "POST", body });
      const id: Identity = {
        slug,
        groupName: res.group.name,
        memberId: res.member.id,
        memberName: res.member.name,
        token: res.token,
        joinedAt: Date.now(),
      };
      saveIdentity(id);
      onJoined(id);
    } catch (err) {
      if (err instanceof ApiError && err.data.exists) {
        setClaim({ name: String(err.data.name), hasPin: !!err.data.hasPin });
      } else {
        setError(err instanceof ApiError ? err.message : "Something went wrong.");
      }
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (pinOn && pin.length !== 4) return setError("Your PIN needs 4 digits, or turn the PIN off.");
    send({ name, pin: pinOn ? pin : undefined });
  }

  function submitClaim(e: FormEvent) {
    e.preventDefault();
    if (claim?.hasPin && claimPin.length !== 4) return setError("Enter your 4-digit PIN.");
    send({ name: claim!.name, claim: true, pin: claim?.hasPin ? claimPin : undefined });
  }

  const names = members.map((m) => m.name);
  const who =
    names.length === 0
      ? "Be the first to join."
      : names.length <= 3
        ? `${joinNames(names)} ${names.length === 1 ? "is" : "are"} already in.`
        : `${names.slice(0, 2).join(", ")} and ${names.length - 2} others are already in.`;

  return (
    <main className="page narrow">
      <TopBar />
      <div className="hero-card fade-in">
        <span style={{ fontWeight: 500, color: "#e4deff" }}>You&apos;re invited to</span>
        <h1 style={{ overflowWrap: "anywhere" }}>{groupName}</h1>
        <div className="row">
          {members.length > 0 && <AvatarStack members={members} max={4} size={34} />}
          <span className="small" style={{ color: "#f1eeff" }}>
            {who}
          </span>
        </div>
      </div>

      {claim ? (
        <form className="card fade-in" onSubmit={submitClaim} style={{ gap: 16 }}>
          <h2>Is that you, {claim.name}?</h2>
          <p className="muted small">
            {claim.hasPin
              ? `${claim.name} protected their name with a PIN. Enter it to continue on this device.`
              : `Someone called ${claim.name} is already in this group. If it's you on a new device, carry on.`}
          </p>
          {claim.hasPin && (
            <div className="field">
              <label htmlFor="claim-pin">Your PIN</label>
              <input id="claim-pin" className="input pin-input" inputMode="numeric" maxLength={4} autoComplete="off" value={claimPin} onChange={(e) => setClaimPin(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="••••" autoFocus />
            </div>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn primary block" disabled={busy}>
            {busy ? "Checking…" : `Yes, I'm ${claim.name}`}
          </button>
          <button
            type="button"
            className="btn ghost block"
            onClick={() => {
              setClaim(null);
              setClaimPin("");
              setError("");
            }}
          >
            No, I&apos;ll use a different name
          </button>
        </form>
      ) : (
        <form className="stack fade-in" onSubmit={submit} style={{ gap: 18 }}>
          <div className="field">
            <label htmlFor="nick">What should we call you?</label>
            <input id="nick" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name or nickname" maxLength={40} autoComplete="nickname" required />
            <span className="tiny muted">This is how your friends will see you.</span>
          </div>
          <PinField on={pinOn} setOn={setPinOn} pin={pin} setPin={setPin} />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="stack" style={{ gap: 10 }}>
            <button type="submit" className="btn primary block" disabled={busy}>
              {busy ? "Joining…" : name.trim() ? `Join as ${name.trim()}` : "Join group"}
            </button>
            <p className="tiny muted" style={{ textAlign: "center" }}>
              No account needed. We&apos;ll remember you on this device.
            </p>
          </div>
        </form>
      )}
    </main>
  );
}
