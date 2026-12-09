import { getSessionUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { MEMBER_COLORS } from "@/lib/outing";
import { checkPin, cleanPin, cleanText, fail, getGroupBySlug, handle, hashPin, issueToken, linkIfFree, readJson } from "@/lib/server";

/**
 * Join a group. If the name is new, a member is created. If someone with that
 * name already exists, this is treated as "that's me on another device":
 * it needs `claim: true`, plus the PIN if that member set one. A name saved to
 * an account can also be claimed by signing in to that account (and only that
 * way, if it has no PIN).
 */
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/groups/[slug]/members">) => {
  const { slug } = await ctx.params;
  const group = await getGroupBySlug(slug);
  const body = await readJson(req);
  const name = cleanText(body.name, "name", 40)!;
  const pin = cleanPin(body.pin);
  const user = await getSessionUser(req);
  const db = sql();
  const groupOut = { slug: group.slug, name: group.name, organiserId: group.organiser_id };

  const [existing] = await db`
    select id, name, color, pin_hash, pin_failed, pin_locked_until, user_id
    from members where group_id = ${group.id} and lower(name) = lower(${name})`;

  if (existing) {
    const hasPin = !!existing.pin_hash;
    const hasAccount = !!existing.user_id;
    const isMine = !!user && existing.user_id === user.id;
    if (body.claim !== true) {
      fail(409, `${existing.name} is already in this group.`, { exists: true, hasPin, hasAccount, isMine, name: existing.name });
    }
    if (!isMine) {
      if (hasAccount && !hasPin) {
        fail(403, `${existing.name} is saved to an account. Sign in to continue as ${existing.name}.`, { needAccount: true });
      }
      if (hasPin) {
        if (existing.pin_locked_until && new Date(existing.pin_locked_until) > new Date()) {
          fail(429, "Too many wrong PINs. Please try again in 15 minutes.", { needPin: true });
        }
        if (!pin) fail(400, "Please enter your PIN.", { needPin: true, hasAccount });
        if (!checkPin(pin, existing.pin_hash)) {
          const failed = existing.pin_failed + 1;
          await db`
            update members set
              pin_failed = ${failed >= 5 ? 0 : failed},
              pin_locked_until = ${failed >= 5 ? new Date(Date.now() + 15 * 60_000) : null}
            where id = ${existing.id}`;
          fail(403, "That PIN doesn't match.", { needPin: true, hasAccount });
        }
        await db`update members set pin_failed = 0, pin_locked_until = null where id = ${existing.id}`;
      }
    }
    // Signed in and this name isn't saved to anyone yet: save it to this account.
    if (user && !hasAccount) await linkIfFree(group.id, existing.id, user.id);
    const token = await issueToken(existing.id);
    return Response.json({
      group: groupOut,
      member: { id: existing.id, name: existing.name, color: existing.color, hasPin, hasAccount: hasAccount || !!user },
      token,
    });
  }

  const [{ count }] = await db`select count(*)::int as count from members where group_id = ${group.id}`;
  if (count >= 50) fail(400, "This group is full (50 people max).");
  let member;
  try {
    [member] = await db`
      insert into members (group_id, name, color, pin_hash)
      values (${group.id}, ${name}, ${count % MEMBER_COLORS}, ${pin ? hashPin(pin) : null})
      returning id, name, color`;
  } catch (e) {
    if ((e as { code?: string }).code === "23505") fail(409, "Someone just took that name. Try another.");
    throw e;
  }
  const linked = user ? await linkIfFree(group.id, member.id, user.id) : false;
  const token = await issueToken(member.id);
  return Response.json({
    group: groupOut,
    member: { id: member.id, name: member.name, color: member.color, hasPin: !!pin, hasAccount: linked },
    token,
  });
});
