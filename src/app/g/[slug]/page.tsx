import type { Metadata } from "next";
import { Suspense } from "react";
import { GroupClient } from "@/components/GroupClient";
import { PageLoading } from "@/components/ui";
import { getGroupPreview, peopleLine } from "@/lib/preview";
import { DynamicMarker } from "@/components/DynamicMarker";
import { PageTransition } from "@/components/PageTransition";

// What chat apps show when someone pastes a group link.
export async function generateMetadata({ params }: PageProps<"/g/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const g = await getGroupPreview(slug);
  const robots = { index: false, follow: false };
  if (!g) return { title: "Group", robots };
  const people = g.members.map((m) => m.name);
  const description = people.length
    ? `${peopleLine(people)} ${people.length === 1 ? "is" : "are"} planning outings on Meetup. Tap to join, no account needed.`
    : "Tap to join, no account needed.";
  const title = `Join ${g.name}`;
  return {
    title,
    description,
    robots,
    openGraph: { siteName: "Meetup", type: "website", title, description, url: `/g/${slug}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function GroupPage({ params }: PageProps<"/g/[slug]">) {
  return (
    <>
      <DynamicMarker />
      <PageTransition>
        <Suspense fallback={<PageLoading wide />}>
          <Group params={params} />
        </Suspense>
      </PageTransition>
    </>
  );
}

async function Group({ params }: { params: PageProps<"/g/[slug]">["params"] }) {
  const { slug } = await params;
  return <GroupClient slug={slug} />;
}
