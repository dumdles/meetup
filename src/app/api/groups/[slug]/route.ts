import { sql } from "@/lib/db";
import type { GroupData } from "@/lib/outing";
import { getGroupBySlug, handle, listMembers, outingColumns, toOuting } from "@/lib/server";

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
    group: { slug: group.slug, name: group.name },
    members,
    outings: rows.map((r) => ({ ...toOuting(r), responded: r.responded as string[] })),
  };
  return Response.json(data);
});
