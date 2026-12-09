import { getSessionUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { fail, handle, hashToken, issueToken, linkIfFree, readJson } from "@/lib/server";

type Notice =
  | { kind: "gone"; slug: string }
  | { kind: "other-account"; slug: string; groupName: string; memberName: string }
  | { kind: "switched"; slug: string; groupName: string; from: string; to: string };

/**
 * Keeps this device and the signed-in account in step.
 * 1. Saves the device's groups to the account (each proven by its member token).
 * 2. Returns every group saved to the account, with a fresh token for any the
 *    device doesn't have yet, so a new phone gets all your groups back.
 */
export const POST = handle(async (req: Request) => {
  const user = await getSessionUser(req);
  if (!user) fail(401, "Please sign in first.");
  const body = await readJson(req);
  const items = (Array.isArray(body.memberships) ? body.memberships : []).slice(0, 200) as unknown[];
  const db = sql();
  const notices: Notice[] = [];
  const onDevice = new Map<string, string>(); // slug -> member id the device holds a working token for

  for (const raw of items) {
    const it = raw as { slug?: unknown; token?: unknown };
    if (typeof it.slug !== "string" || typeof it.token !== "string" || it.token.length > 100) continue;
    const [m] = await db`
      select m.id, m.name, m.user_id, m.group_id, g.slug, g.name as group_name
      from member_tokens t join members m on m.id = t.member_id join groups g on g.id = m.group_id
      where t.token_hash = ${hashToken(it.token)}`;
    if (!m || m.slug !== it.slug) {
      notices.push({ kind: "gone", slug: it.slug }); // removed from the group, or the group was deleted
      continue;
    }
    if (m.user_id && m.user_id !== user.id) {
      notices.push({ kind: "other-account", slug: m.slug, groupName: m.group_name, memberName: m.name });
      continue;
    }
    if (!m.user_id) await linkIfFree(m.group_id, m.id, user.id);
    onDevice.set(m.slug, m.id);
  }

  const rows = await db`
    select m.id, m.name, g.slug, g.name as group_name
    from members m join groups g on g.id = m.group_id
    where m.user_id = ${user.id}
    order by m.created_at`;

  const memberships = [];
  for (const r of rows) {
    const held = onDevice.get(r.slug);
    if (held && held !== r.id) {
      // This device was someone else in this group; the account's member wins.
      const [old] = await db`select name from members where id = ${held}`;
      notices.push({ kind: "switched", slug: r.slug, groupName: r.group_name, from: old?.name ?? "", to: r.name });
    }
    memberships.push({
      slug: r.slug as string,
      groupName: r.group_name as string,
      memberId: r.id as string,
      memberName: r.name as string,
      token: held === r.id ? undefined : await issueToken(r.id),
    });
  }
  return Response.json({ memberships, notices });
});
