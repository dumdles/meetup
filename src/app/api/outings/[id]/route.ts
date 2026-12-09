import { sql } from "@/lib/db";
import type { OutingData } from "@/lib/outing";
import { fail, getOuting, handle, listMembers, requireMember } from "@/lib/server";

export const GET = handle(async (_req: Request, ctx: RouteContext<"/api/outings/[id]">) => {
  const { id } = await ctx.params;
  const { outing, group } = await getOuting(id);
  const members = await listMembers(group.id);
  const rows = await sql()`select member_id, slots from availability where outing_id = ${outing.id}`;
  const availability: Record<string, string[]> = {};
  for (const r of rows) availability[r.member_id] = r.slots;
  const data: OutingData = { group: { slug: group.slug, name: group.name }, members, outing, availability };
  return Response.json(data);
});

// Only the person who planned the outing can delete it.
export const DELETE = handle(async (req: Request, ctx: RouteContext<"/api/outings/[id]">) => {
  const { id } = await ctx.params;
  const { outing, group } = await getOuting(id);
  const me = await requireMember(req, group.id);
  if (outing.createdBy && outing.createdBy !== me.id) fail(403, "Only the person who planned this outing can delete it.");
  await sql()`delete from outings where id = ${outing.id}`;
  return Response.json({ ok: true });
});
