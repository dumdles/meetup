import type { Metadata } from "next";
import { Suspense } from "react";
import { OutingClient } from "@/components/OutingClient";
import { PageLoading } from "@/components/ui";
import { getOutingPreview } from "@/lib/preview";
import { formatDateRange, formatDay, formatDuration, formatTimeRange, parseKey } from "@/lib/time";
import { DynamicMarker } from "@/components/DynamicMarker";
import { PageTransition } from "@/components/PageTransition";

// What chat apps show when someone pastes an outing link.
export async function generateMetadata({ params }: PageProps<"/g/[slug]/o/[id]">): Promise<Metadata> {
  const { slug, id } = await params;
  const p = await getOutingPreview(slug, id);
  const robots = { index: false, follow: false };
  if (!p) return { title: "Outing", robots };
  const o = p.outing;
  let title: string;
  let description: string;
  if (o.finalStart && o.finalEnd) {
    const s = parseKey(o.finalStart);
    const e = parseKey(o.finalEnd);
    title = `It's on: ${o.title}`;
    description = `${formatDay(s.date)}, ${formatTimeRange(s.minutes, e.minutes)} with ${p.group.name}. Tap to add it to your calendar.`;
  } else {
    const replied = Object.keys(p.availability).length;
    title = o.title;
    description = `Mark when you're free: ${formatDateRange(o.startDate, o.endDate)}, ${formatTimeRange(o.dayStart, o.dayEnd)}, for ${formatDuration(o.duration)}. ${replied} of ${p.members.length} in ${p.group.name} have replied.`;
  }
  return {
    title,
    description,
    robots,
    openGraph: { siteName: "Meetup", type: "website", title, description, url: `/g/${slug}/o/${id}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function OutingPage({ params }: PageProps<"/g/[slug]/o/[id]">) {
  return (
    <>
      <DynamicMarker />
      <PageTransition>
        <Suspense fallback={<PageLoading wide />}>
          <OutingLoader params={params} />
        </Suspense>
      </PageTransition>
    </>
  );
}

async function OutingLoader({ params }: { params: PageProps<"/g/[slug]/o/[id]">["params"] }) {
  const { slug, id } = await params;
  return <OutingClient slug={slug} id={id} />;
}
