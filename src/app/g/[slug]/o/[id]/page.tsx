import { Suspense } from "react";
import { OutingClient } from "@/components/OutingClient";
import { PageLoading } from "@/components/ui";

export const metadata = { title: "Outing" };

export default function OutingPage({ params }: PageProps<"/g/[slug]/o/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <OutingLoader params={params} />
    </Suspense>
  );
}

async function OutingLoader({ params }: { params: PageProps<"/g/[slug]/o/[id]">["params"] }) {
  const { slug, id } = await params;
  return <OutingClient slug={slug} id={id} />;
}
