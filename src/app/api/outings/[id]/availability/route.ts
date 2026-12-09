import { sql } from "@/lib/db";
import { outingSlots } from "@/lib/outing";
import { fail, getOuting, handle, readJson, requireMember } from "@/lib/server";

// Save the caller's free slots for an outing (replaces what they had before).
export const PUT = handle(async (req: Request, ctx: RouteContext<"/api/outings/[id]/availability">) => {
  const { id } = await ctx.params;
  const { outing, group } = await getOuting(id);
  const me = await requireMember(req, group.id);
  const body = await readJson(req);
  if (!Array.isArray(body.slots)) fail(400, "Invalid times.");
  const valid = new Set(outingSlots(outing));
  const slots = [...new Set(body.slots as unknown[])];
  if (slots.some((s) => typeof s !== "string" || !valid.has(s))) fail(400, "Some of those times aren't part of this outing.");
  const sorted = (slots as string[]).sort();
  await sql()`
    insert into availability (outing_id, member_id, slots, updated_at)
    values (${outing.id}, ${me.id}, ${sorted}, now())
    on conflict (outing_id, member_id) do update set slots = excluded.slots, updated_at = now()`;
  return Response.json({ ok: true, slots: sorted });
});
