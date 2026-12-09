import { sql } from "@/lib/db";
import { cleanText, fail, getGroupBySlug, handle, readJson, requireMember } from "@/lib/server";
import { addDays, daysBetween, isDate, isValidTimeZone, todayIn } from "@/lib/time";

function int(v: unknown, field: string) {
  if (typeof v !== "number" || !Number.isInteger(v)) fail(400, `Invalid ${field}.`);
  return v;
}

// Plan a new outing in a group.
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/groups/[slug]/outings">) => {
  const { slug } = await ctx.params;
  const group = await getGroupBySlug(slug);
  const me = await requireMember(req, group.id);
  const body = await readJson(req);

  const title = cleanText(body.title, "title", 80)!;
  const notes = cleanText(body.notes, "note", 500, false);
  const timezone = body.timezone;
  if (!isValidTimeZone(timezone)) fail(400, "Invalid time zone.");
  const { startDate, endDate } = body;
  if (!isDate(startDate) || !isDate(endDate)) fail(400, "Please pick the dates.");
  if (endDate < startDate) fail(400, "The last day must be on or after the first day.");
  if (daysBetween(startDate, endDate) >= 28) fail(400, "Pick a range of 4 weeks or less.");
  if (startDate < addDays(todayIn(timezone), -1)) fail(400, "The dates can't be in the past.");

  const dayStart = int(body.dayStart, "start time");
  const dayEnd = int(body.dayEnd, "end time");
  const duration = int(body.duration, "length");
  if (dayStart < 0 || dayEnd > 1440 || dayStart % 30 || dayEnd % 30 || dayEnd <= dayStart) {
    fail(400, "Please pick a valid time window.");
  }
  if (duration < 30 || duration % 30 || duration > 720) fail(400, "Please pick how long it lasts.");
  if (duration > dayEnd - dayStart) {
    fail(400, "The outing is longer than the time window. Widen the window or shorten the outing.");
  }

  const [row] = await sql()`
    insert into outings (group_id, title, notes, start_date, end_date, day_start, day_end, duration, timezone, created_by)
    values (${group.id}, ${title}, ${notes}, ${startDate}, ${endDate}, ${dayStart}, ${dayEnd}, ${duration}, ${timezone}, ${me.id})
    returning id`;
  return Response.json({ id: row.id });
});
