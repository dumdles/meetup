"use client";
// The browser side of accounts (Better Auth). Created on first use, in the browser only.
import { createAuthClient } from "better-auth/client";

let client: ReturnType<typeof createAuthClient> | null = null;

export function authClient() {
  client ??= createAuthClient();
  return client;
}

/** Friendly words for Better Auth's error codes. */
export function authErrorMessage(e: { code?: string; message?: string; status?: number } | null | undefined) {
  switch (e?.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_PASSWORD":
    case "CREDENTIAL_ACCOUNT_NOT_FOUND":
      return "That email and password don't match.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "That email already has an account. Sign in instead.";
    case "PASSWORD_TOO_SHORT":
      return "Use at least 8 characters for your password.";
    case "PASSWORD_TOO_LONG":
      return "That password is too long.";
    case "INVALID_EMAIL":
      return "That doesn't look like an email address.";
    case "INVALID_TOKEN":
      return "This link has expired or was already used. Ask for a new one.";
    case "SESSION_EXPIRED":
      return "For safety, please sign out and back in, then try again.";
  }
  if (e?.status === 429) return "Too many tries. Please wait a minute and try again.";
  return e?.message || "Something went wrong. Please try again.";
}
