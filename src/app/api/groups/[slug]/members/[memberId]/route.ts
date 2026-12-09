import { sql } from "@/lib/db";
import { checkUuid, fail, getGroupBySlug, handle, requireMember, requireOrganiser } from "@/lib/server";

/**
 * Leave the group (your own member), or remove someone (organiser only).
 * Their availability goes with them. If nobody is left, the group is deleted.
 */
export const DELETE = handle(async (req: Request, ctx: RouteContext<"/api/groups/[slug]/members/[memberId]">) => {
  const { slug, memberId } = await ctx.params;
  checkUuid(memberId, "person");
  const group = await getGroupBySlug(slug);
  const me = await requireMember(req, group.id);
  if (memberId !== me.id) requireOrganiser(group, me, "remove people");

  const db = sql();
  const result = await db.begin(async (tx) => {
    const gone = await tx`delete from members where id = ${memberId} and group_id = ${group.id} returning id`;
    if (gone.length === 0) fail(404, "That person isn't in this group any more.");
    const [{ left }] = await tx`select count(*)::int as left from members where group_id = ${group.id}`;
    if (left === 0) {
      await tx`delete from groups where id = ${group.id}`;
      return { groupDeleted: true };
    }
    return { groupDeleted: false };
  });
  return Response.json({ ok: true, ...result });
});
