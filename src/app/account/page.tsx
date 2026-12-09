import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountClient } from "@/components/AccountClient";
import { PageTransition } from "@/components/PageTransition";
import { PageLoading } from "@/components/ui";

export const metadata: Metadata = {
  title: "Your account",
  description: "Save your Meetup groups to an account, so they follow you to any device.",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <PageTransition>
      <Suspense fallback={<PageLoading />}>
        <AccountClient />
      </Suspense>
    </PageTransition>
  );
}
