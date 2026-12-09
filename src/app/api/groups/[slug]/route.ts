import { sql } from "@/lib/db";
import type { GroupData } from "@/lib/outing";
import { cleanText, getGroupBySlug, handle, listMembers, outingColumns, readJson, requireMember, requireOrganiser, toOuting } from "@/lib/server";

export const GET = handle(async (_req: Request, ctx: RouteContext<"/api/groups/[slug]">) => {
  const { slug } = await ctx.params;
  const group = await getGroupBySlug(slug);
  const members = await listMembers(group.id);
  const rows = await sql()`
    select ${outingColumns()},
      coalesce(array_agg(a.member_id) filter (where a.member_id is not null), '{}') as responded
    from outings o
    left join availability a on a.outing_id = o.id
    where o.group_id = ${group.id}
    group by o.id
    order by o.created_at desc`;
  const data: GroupData = {
    group: { slug: group.slug, name: group.name, organiserId: group.organiser_id },
    members,
    outings: rows.map((r) => ({ ...toOuting(r), responded: r.responded as string[] })),
  };
  return Response.json(data);
});

// Rename the group (organiser only).
export const PATCH = handle(async (req: Request, ctx: RouteContext<"/api/groups/[slug]">) => {
  const { slug } = await ctx.params;
  const group = await getGroupBySlug(slug);
  const me = await requireMember(req, group.id);
  requireOrganiser(group, me, "rename it");
  const body = await readJson(req);
  const name = cleanText(body.name, "group name", 60)!;
  await sql()`update groups set name = ${name} where id = ${group.id}`;
  return Response.json({ group: { slug: group.slug, name, organiserId: group.organiser_id } });
});

// Delete the group with all its outings (organiser only).
export const DELETE = handle(async (req: Request, ctx: RouteContext<"/api/groups/[slug]">) => {
  const { slug } = await ctx.params;
  const group = await getGroupBySlug(slug);
  const me = await requireMember(req, group.id);
  requireOrganiser(group, me, "delete it");
  await sql()`delete from groups where id = ${group.id}`;
  return Response.json({ ok: true });
});
