"use client";
import type { ReactNode } from "react";
import type { AccountsConfig } from "@/lib/auth-config";
import { AccountProvider } from "./account";
import { ConfirmProvider, ToastProvider } from "./overlays";

export function Providers({ accounts, children }: { accounts: AccountsConfig; children: ReactNode }) {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <AccountProvider config={accounts}>{children}</AccountProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}
