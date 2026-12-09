import "server-only";
import { sql } from "./db";
import type { Member, Outing } from "./outing";
import { outingColumns, toOuting } from "./server";

// Data for link previews (page titles and preview images). These never throw:
// if anything goes wrong, the page just falls back to the generic preview.

const SLUG = /^[a-z0-9]{6,20}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type PreviewMember = Pick<Member, "id" | "name" | "color">;

export type GroupPreview = { name: string; members: PreviewMember[]; openOutings: number };
export type OutingPreview = {
  group: { name: string };
  outing: Outing;
  members: PreviewMember[];
  availability: Record<string, string[]>;
};

export async function getGroupPreview(slug: string): Promise<GroupPreview | null> {
  if (!SLUG.test(slug)) return null;
  try {
    const [g] = await sql()`select id, name from groups where slug = ${slug}`;
    if (!g) return null;
    const members = await sql()`select id, name, color from members where group_id = ${g.id} order by created_at`;
    const [{ count }] = await sql()`select count(*)::int as count from outings where group_id = ${g.id} and final_start is null`;
    return { name: g.name, members: members.map((m) => ({ id: m.id, name: m.name, color: m.color })), openOutings: count };
  } catch (e) {
    console.error("group preview failed", e);
    return null;
  }
}

export async function getOutingPreview(slug: string, id: string): Promise<OutingPreview | null> {
  if (!SLUG.test(slug) || !UUID.test(id)) return null;
  try {
    const [r] = await sql()`
      select ${outingColumns()}, g.id as gid, g.name as group_name
      from outings o join groups g on g.id = o.group_id
      where o.id = ${id} and g.slug = ${slug}`;
    if (!r) return null;
    const members = await sql()`select id, name, color from members where group_id = ${r.gid} order by created_at`;
    const rows = await sql()`select member_id, slots from availability where outing_id = ${id}`;
    const availability: Record<string, string[]> = {};
    for (const a of rows) availability[a.member_id] = a.slots;
    return {
      group: { name: r.group_name },
      outing: toOuting(r),
      members: members.map((m) => ({ id: m.id, name: m.name, color: m.color })),
      availability,
    };
  } catch (e) {
    console.error("outing preview failed", e);
    return null;
  }
}

/** "Wei Ling, Arjun and 3 others" */
export function peopleLine(names: string[]) {
  if (names.length === 0) return "";
  if (names.length <= 3) return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `${names.slice(0, 2).join(", ")} and ${names.length - 2} others`;
}
