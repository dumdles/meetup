"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { getIdentities, IDENTITIES_EVENT, type Identity } from "@/lib/client";
import { AccountAvatar, useAccount } from "./account";
import { Sheet, useConfirm, useToast } from "./overlays";
import { BackLink, GoogleLogo, Icon, PageLoading, TopBar } from "./ui";

/** Only allow going back to a page on this site. */
function safeNext(v: string | null) {
  return v && v.startsWith("/") && !v.startsWith("//") ? v : null;
}

const OAUTH_ERRORS: Record<string, string> = {
  account_not_linked: "That email already has a Meetup password. Sign in with your email and password instead.",
  access_denied: "Google sign-in was cancelled.",
};

/** Problems that can come back after "Connect Google". */
const LINK_ERRORS: Record<string, string> = {
  access_denied: "Connecting Google was cancelled.",
  account_already_linked_to_different_user: "That Google account is already used by another Meetup account. Sign in with Google to use that one, or pick a different Google account.",
  unable_to_link_account: "Couldn't connect that Google account. Please try again.",
};

type Methods = { password: boolean; google: boolean };

export function AccountClient() {
  const { config, status, user } = useAccount();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const oauthError = params.get("error");

  if (status === "loading") return <PageLoading />;

  return (
    <main className="page narrow">
      <TopBar left={<BackLink href={next ?? "/"} label="Back" />} />
      {status === "off" ? (
        <div className="card fade-in">
          <h2>Accounts are coming soon</h2>
          <p className="muted">Saving groups to an account isn&apos;t switched on for this site yet. Your groups are kept on this device.</p>
          <Link href="/" className="btn primary">
            Go to your groups
          </Link>
        </div>
      ) : user ? (
        <SignedIn />
      ) : (
        <SignInPanel next={next} oauthError={oauthError ? (OAUTH_ERRORS[oauthError] ?? "Sign-in didn't work. Please try again.") : null} google={config.google} passwordReset={config.passwordReset} />
      )}
    </main>
  );
}

// ---------- Signed out ----------

function SignInPanel({ next, oauthError, google, passwordReset }: { next: string | null; oauthError: string | null; google: boolean; passwordReset: boolean }) {
  const { refresh } = useAccount();
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState(oauthError ?? "");
  const [busy, setBusy] = useState<"" | "google" | "email">("");
  const [sent, setSent] = useState(false);
  const [groupCount, setGroupCount] = useState(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- this device's groups live in localStorage, read after hydration
    setGroupCount(Object.keys(getIdentities()).length);
  }, []);

  async function withGoogle() {
    setBusy("google");
    setError("");
    const { error: e } = await authClient().signIn.social({
      provider: "google",
      callbackURL: next ?? "/account?welcome=1",
      errorCallbackURL: `/account${next ? `?next=${encodeURIComponent(next)}` : ""}`,
    });
    if (e) {
      setError(authErrorMessage(e));
      setBusy("");
    }
    // Otherwise the browser is on its way to Google.
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (mode === "forgot") {
      setBusy("email");
      const { error: err } = await authClient().requestPasswordReset({ email, redirectTo: "/account/reset" });
      setBusy("");
      if (err) return setError(authErrorMessage(err));
      setSent(true);
      return;
    }
    setBusy("email");
    const fallbackName = Object.values(getIdentities()).sort((a, b) => b.joinedAt - a.joinedAt)[0]?.memberName || email.split("@")[0];
    const { error: err } =
      mode === "signup"
        ? await authClient().signUp.email({ email, password, name: name.trim() || fallbackName })
        : await authClient().signIn.email({ email, password });
    if (err) {
      setBusy("");
      return setError(authErrorMessage(err));
    }
    await refresh();
    toast(mode === "signup" ? "Account created. Your groups are saved." : "Signed in", { tone: "success" });
    if (next) router.push(next, { transitionTypes: ["nav-back"] });
    else setBusy("");
  }

  const title = mode === "forgot" ? "Reset your password" : mode === "signup" ? "Create an account" : "Sign in";

  return (
    <div className="stack auth-panel fade-in" style={{ gap: 22 }}>
      <div className="stack" style={{ gap: 8 }}>
        <span className="auth-badge">
          <Icon name="cloud" size={26} />
        </span>
        <h1>{mode === "forgot" ? title : "Save your groups"}</h1>
        <p className="muted">
          {mode === "forgot"
            ? "Enter your email and we'll send you a link to choose a new password."
            : groupCount > 0
              ? `Your ${groupCount === 1 ? "group lives" : `${groupCount} groups live`} on this device only. With an account you can get ${groupCount === 1 ? "it" : "them"} back on any phone or computer.`
              : "With an account, your groups follow you to any phone or computer. It's optional: Meetup works without one."}
        </p>
      </div>

      {mode !== "forgot" && google && (
        <>
          <button type="button" className="btn block google-btn" onClick={withGoogle} disabled={!!busy}>
            {busy === "google" ? <span className="spinner" aria-hidden="true" /> : <GoogleLogo />}
            Continue with Google
          </button>
          <div className="divider">
            <span>or use your email</span>
          </div>
        </>
      )}

      {mode !== "forgot" && (
        <div className="segmented" role="group" aria-label="Sign in or create an account">
          <button type="button" aria-pressed={mode === "signin"} onClick={() => (setMode("signin"), setError(""))}>
            Sign in
          </button>
          <button type="button" aria-pressed={mode === "signup"} onClick={() => (setMode("signup"), setError(""))}>
            Create account
          </button>
        </div>
      )}

      {sent ? (
        <div className="card fade-in" role="status">
          <h2>Check your inbox</h2>
          <p className="muted">If {email} has a Meetup account, we&apos;ve sent a link to reset the password. It works for one hour.</p>
          <button type="button" className="btn" onClick={() => (setMode("signin"), setSent(false))}>
            Back to sign in
          </button>
        </div>
      ) : (
        <form className="stack" onSubmit={submit} style={{ gap: 16 }}>
          {mode === "signup" && (
            <div className="field">
              <label htmlFor="acct-name">
                Your name <span className="muted small">(optional)</span>
              </label>
              <input id="acct-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} placeholder="What friends call you" />
            </div>
          )}
          <div className="field">
            <label htmlFor="acct-email">Email</label>
            <div className="input-icon">
              <Icon name="mail" size={20} />
              <input id="acct-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required placeholder="you@example.com" />
            </div>
          </div>
          {mode !== "forgot" && (
            <div className="field">
              <div className="row spread">
                <label htmlFor="acct-pw">Password</label>
                {mode === "signin" && passwordReset && (
                  <button type="button" className="link-btn small" onClick={() => (setMode("forgot"), setError(""))}>
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="input-icon">
                <Icon name="lock" size={20} />
                <input
                  id="acct-pw"
                  className="input"
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  minLength={8}
                  maxLength={128}
                  required
                  placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
                />
                <button type="button" className="input-action" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Hide password" : "Show password"}>
                  <Icon name={showPw ? "eyeOff" : "eye"} size={20} />
                </button>
              </div>
            </div>
          )}
          {error && (
            <p className="error shake" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn primary block" disabled={!!busy}>
            {busy === "email" ? <span className="spinner" aria-hidden="true" /> : null}
            {mode === "forgot" ? "Send reset link" : mode === "signup" ? "Create account" : "Sign in"}
          </button>
          {mode === "forgot" && (
            <button type="button" className="btn ghost block" onClick={() => (setMode("signin"), setError(""))}>
              Back to sign in
            </button>
          )}
        </form>
      )}
      <p className="tiny muted" style={{ textAlign: "center" }}>
        We only use your email to sign you in. Your friends never see it.
      </p>
    </div>
  );
}

// ---------- Signed in ----------

function SignedIn() {
  const { config, user, notices, refresh, sync, lastSynced } = useAccount();
  const router = useRouter();
  const params = useSearchParams();
  const confirm = useConfirm();
  const toast = useToast();
  const [groups, setGroups] = useState<Identity[]>([]);
  const [error, setError] = useState("");
  const [methods, setMethods] = useState<Methods | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Which ways to sign in this account has.
  useEffect(() => {
    let live = true;
    authClient()
      .listAccounts()
      .then(({ data }) => {
        if (!live || !data) return;
        setMethods({ password: data.some((a) => a.providerId === "credential"), google: data.some((a) => a.providerId === "google") });
      });
    return () => {
      live = false;
    };
  }, [user?.id]);

  useEffect(() => {
    const read = () => setGroups(Object.values(getIdentities()).sort((a, b) => b.joinedAt - a.joinedAt));
    read();
    window.addEventListener(IDENTITIES_EVENT, read);
    return () => window.removeEventListener(IDENTITIES_EVENT, read);
  }, []);

  // Coming back from Google, or from signing in.
  useEffect(() => {
    const linkError = params.get("error");
    if (params.get("welcome")) toast("Signed in. Your groups are saved.", { tone: "success" });
    else if (params.get("linked") === "google") toast("Google connected. You can now sign in with it.", { tone: "success" });
    else if (linkError) toast(LINK_ERRORS[linkError] ?? "Couldn't connect Google. Please try again.", { tone: "error" });
    else return;
    router.replace("/account", { scroll: false });
  }, [params, router, toast]);

  if (!user) return null;

  async function signOut() {
    const ok = await confirm({
      title: "Sign out?",
      message: "Your groups stay on this device. Sign in again any time to keep them in sync.",
      confirmLabel: "Sign out",
    });
    if (!ok) return;
    await authClient().signOut();
    await refresh();
    toast("Signed out");
  }

  async function connectGoogle() {
    setConnecting(true);
    setError("");
    const { error: err } = await authClient().linkSocial({ provider: "google", callbackURL: "/account?linked=google", errorCallbackURL: "/account" });
    if (err) {
      setError(authErrorMessage(err));
      setConnecting(false);
    }
    // Otherwise the browser is on its way to Google.
  }

  return (
    <div className="stack fade-in" style={{ gap: 18 }}>
      <div className="profile-card">
        <AccountAvatar user={user} size={64} />
        <div className="stack" style={{ gap: 2, minWidth: 0 }}>
          <h1 style={{ fontSize: "clamp(26px, 5vw, 34px)", overflowWrap: "anywhere" }}>{user.name || "Your account"}</h1>
          <span className="muted" style={{ overflowWrap: "anywhere" }}>
            {user.email}
          </span>
        </div>
      </div>

      <section className="card" style={{ gap: 12 }}>
        <div className="row" style={{ gap: 12 }}>
          <span className="synced-badge">
            <Icon name="cloud" size={22} />
          </span>
          <div className="stack" style={{ gap: 0 }}>
            <strong>{groups.length === 0 ? "No groups yet" : `${groups.length} ${groups.length === 1 ? "group" : "groups"} saved`}</strong>
            <span className="small muted">{lastSynced ? "Sign in on any device to get them back." : "Syncing…"}</span>
          </div>
          <button type="button" className="btn icon-btn quiet" style={{ marginLeft: "auto" }} onClick={() => sync().then(() => toast("Up to date", { tone: "success" }))} aria-label="Sync now" title="Sync now">
            <Icon name="refresh" size={20} />
          </button>
        </div>
        {groups.length > 0 && (
          <ul className="group-list">
            {groups.map((g, i) => (
              <li key={g.slug} style={{ ["--i" as string]: i }}>
                <Link href={`/g/${g.slug}`} className="group-row" transitionTypes={["nav-forward"]}>
                  <span className="stack" style={{ gap: 0, minWidth: 0 }}>
                    <strong style={{ overflowWrap: "anywhere" }}>{g.groupName}</strong>
                    <span className="tiny muted">You&apos;re {g.memberName}</span>
                  </span>
                  <Icon name="chevronRight" size={18} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {methods && (methods.password || methods.google || config.google) && (
        <section className="card" style={{ gap: 4 }} aria-labelledby="methods-title">
          <h2 id="methods-title" className="eyebrow" style={{ fontFamily: "inherit", marginBottom: 6 }}>
            Ways to sign in
          </h2>
          {methods.password && (
            <div className="method-row">
              <span className="method-icon">
                <Icon name="mail" size={20} />
              </span>
              <span className="stack" style={{ gap: 0, minWidth: 0, flex: 1 }}>
                <strong>Email and password</strong>
                <span className="tiny muted" style={{ overflowWrap: "anywhere" }}>
                  {user.email}
                </span>
              </span>
              <span className="badge mint">
                <Icon name="check" size={12} stroke={3} /> On
              </span>
            </div>
          )}
          {(methods.google || config.google) && (
            <div className="method-row">
              <span className="method-icon">
                <GoogleLogo size={20} />
              </span>
              <span className="stack" style={{ gap: 0, minWidth: 0, flex: 1 }}>
                <strong>Google</strong>
                <span className="tiny muted">{methods.google ? "Connected" : "Sign in with one tap next time"}</span>
              </span>
              {methods.google ? (
                <span className="badge mint">
                  <Icon name="check" size={12} stroke={3} /> On
                </span>
              ) : (
                <button type="button" className="btn small" onClick={connectGoogle} disabled={connecting}>
                  {connecting ? <span className="spinner" aria-hidden="true" /> : null}
                  {connecting ? "Opening Google…" : "Connect"}
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {notices.length > 0 && (
        <section className="stack" style={{ gap: 8 }}>
          {notices.map((n) =>
            n.kind === "switched" ? (
              <p key={n.slug} className="note">
                In <strong>{n.groupName}</strong> you&apos;re now <strong>{n.to}</strong> (saved to your account) instead of {n.from}.
              </p>
            ) : n.kind === "other-account" ? (
              <p key={n.slug} className="note">
                <strong>{n.memberName}</strong> in <strong>{n.groupName}</strong> is saved to a different account, so it stays on this device only.
              </p>
            ) : null,
          )}
        </section>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="stack" style={{ gap: 10 }}>
        <button type="button" className="btn block" onClick={signOut}>
          <Icon name="logout" size={20} />
          Sign out
        </button>
      </div>

      <section className="danger-zone" aria-labelledby="delete-title">
        <div className="stack" style={{ gap: 2 }}>
          <strong id="delete-title">Delete account</strong>
          <span className="small muted">Removes your account and its sign-ins. Your groups stay on this device.</span>
        </div>
        <button type="button" className="btn small danger" onClick={() => setDeleteOpen(true)}>
          <Icon name="trash" size={16} />
          Delete
        </button>
      </section>

      <DeleteAccountSheet open={deleteOpen} onOpenChange={setDeleteOpen} needsPassword={!!methods?.password} />
    </div>
  );
}

/** Asks once more (and for the password, if the account has one) before deleting. */
function DeleteAccountSheet({ open, onOpenChange, needsPassword }: { open: boolean; onOpenChange: (open: boolean) => void; needsPassword: boolean }) {
  const { refresh } = useAccount();
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function openChange(o: boolean) {
    if (!o) {
      setPassword("");
      setError("");
    }
    onOpenChange(o);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (needsPassword && !password) return setError("Enter your password to confirm.");
    setBusy(true);
    setError("");
    const { error: err } = await authClient().deleteUser(needsPassword ? { password } : {});
    setBusy(false);
    if (err) {
      return setError(err.code === "INVALID_PASSWORD" ? "That password isn't right." : authErrorMessage(err));
    }
    openChange(false);
    await refresh();
    toast("Account deleted. Your groups are still on this device.", { icon: "check" });
  }

  return (
    <Sheet open={open} onOpenChange={openChange} title="Delete your account?">
      <form className="stack" style={{ gap: 16 }} onSubmit={submit}>
        <ul className="delete-facts">
          <li>Your account and its sign-ins are removed for good.</li>
          <li>Your groups stay on this device, and friends still see you in them.</li>
          <li>You can make a new account any time, for example with Google.</li>
        </ul>
        {needsPassword && (
          <div className="field">
            <label htmlFor="delete-pw">Your password</label>
            <input id="delete-pw" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
          </div>
        )}
        {error && (
          <p className="error shake" role="alert">
            {error}
          </p>
        )}
        <div className="confirm-actions">
          <button type="button" className="btn" onClick={() => openChange(false)}>
            Cancel
          </button>
          <button type="submit" className="btn danger-solid" disabled={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}
            Delete account
          </button>
        </div>
      </form>
    </Sheet>
  );
}
