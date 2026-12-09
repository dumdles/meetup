"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { useToast } from "./overlays";
import { BackLink, Icon, TopBar } from "./ui";

/** Where the "reset your password" email link lands. */
export function ResetPasswordClient() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const token = params.get("token");
  const linkError = params.get("error");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    setError("");
    const { error: err } = await authClient().resetPassword({ newPassword: password, token });
    if (err) {
      setBusy(false);
      return setError(authErrorMessage(err));
    }
    toast("Password changed. Sign in with your new password.", { tone: "success" });
    router.replace("/account");
  }

  return (
    <main className="page narrow">
      <TopBar left={<BackLink href="/account" label="Back to your account" />} />
      {!token || linkError ? (
        <div className="card fade-in">
          <h2>This link has expired</h2>
          <p className="muted">Reset links work once, for one hour. Ask for a new one from the sign-in page.</p>
          <Link href="/account" className="btn primary">
            Go to sign in
          </Link>
        </div>
      ) : (
        <form className="stack auth-panel fade-in" onSubmit={submit} style={{ gap: 18 }}>
          <div className="stack" style={{ gap: 8 }}>
            <span className="auth-badge">
              <Icon name="lock" size={26} />
            </span>
            <h1>Choose a new password</h1>
            <p className="muted">Use at least 8 characters.</p>
          </div>
          <div className="field">
            <label htmlFor="new-pw">New password</label>
            <div className="input-icon">
              <Icon name="lock" size={20} />
              <input id="new-pw" className="input" type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} required autoFocus />
              <button type="button" className="input-action" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}>
                <Icon name={show ? "eyeOff" : "eye"} size={20} />
              </button>
            </div>
          </div>
          {error && (
            <p className="error shake" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn primary block" disabled={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}
            Save new password
          </button>
        </form>
      )}
    </main>
  );
}
