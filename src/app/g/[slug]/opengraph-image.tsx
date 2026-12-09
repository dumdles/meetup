import { ImageResponse } from "next/og";
import { Avatars, Brand, C, GenericCard, OG_SIZE, clamp, ogFonts } from "@/lib/og";
import { getGroupPreview, peopleLine } from "@/lib/preview";

export const alt = "Invitation to a group on Meetup";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [g, fonts] = await Promise.all([getGroupPreview(slug), ogFonts()]);
  if (!g) return new ImageResponse(<GenericCard />, { ...OG_SIZE, fonts });
  const name = clamp(g.name, 34);
  const nameSize = name.length > 22 ? 92 : 120;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: C.grape, padding: 72 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Brand color="#FFFFFF" />
          <div style={{ display: "flex", padding: "14px 28px", borderRadius: 999, background: "#FFFFFF", color: C.grape, fontFamily: "Inter", fontWeight: 700, fontSize: 28 }}>Tap to join</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontFamily: "Inter", fontWeight: 500, fontSize: 38, color: "#E4DEFF" }}>You&apos;re invited to</div>
          <div style={{ fontFamily: "Bricolage", fontSize: nameSize, lineHeight: 1, letterSpacing: -3, color: "#FFFFFF" }}>{name}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          {g.members.length > 0 && <Avatars people={g.members} ring={C.grape} size={76} />}
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 32, color: "#FFFFFF" }}>
              {g.members.length ? `${clamp(peopleLine(g.members.map((m) => m.name)), 44)} ${g.members.length === 1 ? "is" : "are"} in` : "Be the first to join"}
            </div>
            <div style={{ fontFamily: "Inter", fontWeight: 500, fontSize: 26, color: "#E4DEFF" }}>No account needed, just your name</div>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts },
  );
}
