"use client";
// Group settings: rename the group, see who's in it, remove people, leave or delete.
// Only the organiser (whoever made the group) can rename, remove people or delete.
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, ApiError, removeIdentity, updateGroupName, type Identity } from "@/lib/client";
import type { GroupData } from "@/lib/outing";
import { Sheet, useConfirm, useToast } from "./overlays";
import { Avatar, Icon } from "./ui";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug: string;
  data: GroupData;
  me: Identity;
  /** Called after a change so the page can reload. */
  onChanged: (data?: Partial<GroupData["group"]>) => void;
  /** Called just before this device leaves the group, so the page doesn't flash the join screen. */
  onLeaving: () => void;
};

export function GroupSettings({ open, onOpenChange, slug, data, me, onChanged, onLeaving }: Props) {
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const [name, setName] = useState(data.group.name);
  const [renaming, setRenaming] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const isOrganiser = data.group.organiserId === me.memberId;
  const organiser = data.members.find((m) => m.id === data.group.organiserId);
  const others = data.members.filter((m) => m.id !== me.memberId);
  const groupName = data.group.name;

  function openChange(o: boolean) {
    if (o) {
      setName(groupName);
      setError("");
    }
    onOpenChange(o);
  }

  function failed(e: unknown) {
    const msg = e instanceof ApiError ? e.message : "Something went wrong.";
    setError(msg);
    toast(msg, { tone: "error" });
  }

  async function rename(e: FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean || clean === groupName) return;
    setRenaming(true);
    setError("");
    try {
      await api(`/api/groups/${slug}`, { method: "PATCH", body: { name: clean }, token: me.token });
      updateGroupName(slug, clean);
      onChanged({ name: clean });
      toast("Group renamed", { tone: "success" });
    } catch (err) {
      failed(err);
    } finally {
      setRenaming(false);
    }
  }

  async function remove(memberId: string, memberName: string) {
    const ok = await confirm({
      title: `Remove ${memberName}?`,
      message: `${memberName} and the times they marked will be taken out of every outing here. They can join again with the link.`,
      confirmLabel: "Remove",
      danger: true,
    });
    if (!ok) return;
    setBusy(memberId);
    setError("");
    try {
      await api(`/api/groups/${slug}/members/${memberId}`, { method: "DELETE", token: me.token });
      toast(`${memberName} was removed`, { icon: "check" });
      onChanged();
    } catch (err) {
      failed(err);
    } finally {
      setBusy(null);
    }
  }

  function goHome() {
    onOpenChange(false);
    router.push("/", { transitionTypes: ["nav-back"] });
  }

  async function leave() {
    const alone = others.length === 0;
    // The next organiser is whoever joined first after you (people are listed in join order).
    const nextOrganiser = isOrganiser ? others[0]?.name : null;
    const ok = await confirm({
      title: alone ? `Leave and delete ${groupName}?` : `Leave ${groupName}?`,
      message: alone
        ? "You're the only one here, so leaving deletes the group and its outings."
        : `The times you marked will be taken out of every outing.${nextOrganiser ? ` ${nextOrganiser} will become the organiser.` : ""} You can join again with the link.`,
      confirmLabel: alone ? "Leave and delete" : "Leave group",
      danger: true,
    });
    if (!ok) return;
    setBusy("leave");
    setError("");
    try {
      await api(`/api/groups/${slug}/members/${me.memberId}`, { method: "DELETE", token: me.token });
      onLeaving();
      goHome();
      removeIdentity(slug);
      toast(alone ? `${groupName} was deleted` : `You left ${groupName}`, { icon: "door" });
    } catch (err) {
      failed(err);
      setBusy(null);
    }
  }

  async function deleteGroup() {
    const ok = await confirm({
      title: `Delete ${groupName}?`,
      message: `This deletes the group and all ${data.outings.length === 1 ? "its outing" : `${data.outings.length} outings`} for everyone. You can't undo this.`,
      confirmLabel: "Delete group",
      danger: true,
    });
    if (!ok) return;
    setBusy("delete");
    setError("");
    try {
      await api(`/api/groups/${slug}`, { method: "DELETE", token: me.token });
      onLeaving();
      goHome();
      removeIdentity(slug);
      toast(`${groupName} was deleted`, { icon: "trash" });
    } catch (err) {
      failed(err);
      setBusy(null);
    }
  }

  return (
    <Sheet open={open} onOpenChange={openChange} title="Group settings" wide>
      {isOrganiser ? (
        <form className="field" onSubmit={rename}>
          <label htmlFor="group-name">Group name</label>
          <div className="rename-row">
            <input id="group-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoComplete="off" />
            <button type="submit" className="btn primary" disabled={renaming || !name.trim() || name.trim() === groupName}>
              {renaming ? <span className="spinner" aria-label="Saving" /> : "Save"}
            </button>
          </div>
        </form>
      ) : (
        <p className="note">
          <Icon name="crown" size={16} /> {organiser ? `${organiser.name} is the organiser.` : "This group has no organiser."} Only they can rename the group, remove people or delete it.
        </p>
      )}

      <section className="stack" style={{ gap: 10 }} aria-labelledby="people-title">
        <h3 id="people-title" className="eyebrow">
          People · {data.members.length}
        </h3>
        <ul className="people-list">
          {data.members.map((m, i) => {
            const mine = m.id === me.memberId;
            const isOrg = m.id === data.group.organiserId;
            return (
              <li key={m.id} className="person-row" style={{ ["--i" as string]: i }}>
                <Avatar member={m} size={38} />
                <span className="person-name">
                  <strong>{m.name}</strong>
                  {mine && <span className="badge">You</span>}
                  {isOrg && (
                    <span className="badge grape">
                      <Icon name="crown" size={12} stroke={2.6} /> Organiser
                    </span>
                  )}
                </span>
                {isOrganiser && !mine && (
                  <button type="button" className="btn icon-btn quiet danger" onClick={() => remove(m.id, m.name)} disabled={busy !== null} aria-label={`Remove ${m.name}`} title={`Remove ${m.name}`}>
                    {busy === m.id ? <span className="spinner" /> : <Icon name="close" size={18} />}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="settings-actions">
        <button type="button" className="btn" onClick={leave} disabled={busy !== null}>
          {busy === "leave" ? <span className="spinner" /> : <Icon name="door" size={18} />}
          Leave group
        </button>
        {isOrganiser && (
          <button type="button" className="btn danger" onClick={deleteGroup} disabled={busy !== null}>
            {busy === "delete" ? <span className="spinner" /> : <Icon name="trash" size={18} />}
            Delete group
          </button>
        )}
      </div>
    </Sheet>
  );
}
