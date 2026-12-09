import type { Metadata } from "next";
import { Suspense } from "react";
import { PageTransition } from "@/components/PageTransition";
import { ResetPasswordClient } from "@/components/ResetPasswordClient";
import { PageLoading } from "@/components/ui";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false } };

export default function ResetPasswordPage() {
  return (
    <PageTransition>
      <Suspense fallback={<PageLoading />}>
        <ResetPasswordClient />
      </Suspense>
    </PageTransition>
  );
}
