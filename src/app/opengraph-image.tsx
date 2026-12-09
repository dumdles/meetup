import { ImageResponse } from "next/og";
import { GenericCard, OG_SIZE, ogFonts } from "@/lib/og";

export const alt = "Meetup: find a time that works for everyone";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(<GenericCard />, { ...OG_SIZE, fonts: await ogFonts() });
}
