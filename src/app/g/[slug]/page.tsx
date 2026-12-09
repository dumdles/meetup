import { Suspense } from "react";
import { GroupClient } from "@/components/GroupClient";
import { PageLoading } from "@/components/ui";

export const metadata = { title: "Group" };

export default function GroupPage({ params }: PageProps<"/g/[slug]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Group params={params} />
    </Suspense>
  );
}

async function Group({ params }: { params: PageProps<"/g/[slug]">["params"] }) {
  const { slug } = await params;
  return <GroupClient slug={slug} />;
}
