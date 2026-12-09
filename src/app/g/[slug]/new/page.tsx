import { Suspense } from "react";
import { NewOutingClient } from "@/components/NewOutingClient";
import { PageLoading } from "@/components/ui";

export const metadata = { title: "Plan an outing" };

export default function NewOutingPage({ params }: PageProps<"/g/[slug]/new">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <NewOuting params={params} />
    </Suspense>
  );
}

async function NewOuting({ params }: { params: PageProps<"/g/[slug]/new">["params"] }) {
  const { slug } = await params;
  return <NewOutingClient slug={slug} />;
}
