import { fail, getOuting, handle } from "@/lib/server";
import { parseKey, zonedToUtc } from "@/lib/time";

function icsDate(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsText(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

// A calendar file (.ics) for a locked-in outing. Works with Apple Calendar, Outlook and Google.
export const GET = handle(async (req: Request, ctx: RouteContext<"/api/outings/[id]/calendar">) => {
  const { id } = await ctx.params;
  const { outing, group } = await getOuting(id);
  if (!outing.finalStart || !outing.finalEnd) fail(404, "This outing doesn't have a final time yet.");
  const s = parseKey(outing.finalStart);
  const e = parseKey(outing.finalEnd);
  const start = zonedToUtc(s.date, s.minutes, outing.timezone);
  const end = zonedToUtc(e.date, e.minutes, outing.timezone);
  const url = new URL(`/g/${group.slug}/o/${outing.id}`, req.url).toString();
  const description = [outing.notes, `Planned with ${group.name} on Meetup: ${url}`].filter(Boolean).join("\n\n");
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Meetup//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${outing.id}@meetup`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(outing.title)}`,
    `DESCRIPTION:${icsText(description)}`,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  const filename = outing.title.replace(/[^\w -]/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "outing";
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.ics"`,
      "Cache-Control": "no-store",
    },
  });
});
