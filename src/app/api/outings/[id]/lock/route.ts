import { sql } from "@/lib/db";
import { fail, getOuting, handle, readJson, requireMember } from "@/lib/server";
import { listDates, parseKey } from "@/lib/time";

const KEY = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// Lock in the final time. Anyone in the group can do this.
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/outings/[id]/lock">) => {
  const { id } = await ctx.params;
  const { outing, group } = await getOuting(id);
  const me = await requireMember(req, group.id);
  const body = await readJson(req);
  const { start, end } = body;
  if (typeof start !== "string" || typeof end !== "string" || !KEY.test(start) || !KEY.test(end)) {
    fail(400, "Invalid time.");
  }
  const s = parseKey(start);
  const e = parseKey(end);
  const dates = listDates(outing.startDate, outing.endDate);
  if (!dates.includes(s.date) || s.date !== e.date) fail(400, "That time isn't part of this outing.");
  if (s.minutes < outing.dayStart || e.minutes > outing.dayEnd || e.minutes <= s.minutes) {
    fail(400, "That time isn't part of this outing.");
  }
  await sql()`update outings set final_start = ${start}, final_end = ${end}, locked_by = ${me.id} where id = ${outing.id}`;
  return Response.json({ ok: true });
});

// Unlock, so the group can pick a different time.
export const DELETE = handle(async (req: Request, ctx: RouteContext<"/api/outings/[id]/lock">) => {
  const { id } = await ctx.params;
  const { outing, group } = await getOuting(id);
  await requireMember(req, group.id);
  await sql()`update outings set final_start = null, final_end = null, locked_by = null where id = ${outing.id}`;
  return Response.json({ ok: true });
});
