import { Suspense } from "react";
import { NewOutingClient } from "@/components/NewOutingClient";
import { PageLoading } from "@/components/ui";
import { PageTransition } from "@/components/PageTransition";

export const metadata = { title: "Plan an outing" };

export default function NewOutingPage({ params }: PageProps<"/g/[slug]/new">) {
  return (
    <PageTransition>
      <Suspense fallback={<PageLoading wide />}>
        <NewOuting params={params} />
      </Suspense>
    </PageTransition>
  );
}

async function NewOuting({ params }: { params: PageProps<"/g/[slug]/new">["params"] }) {
  const { slug } = await params;
  return <NewOutingClient slug={slug} />;
}
