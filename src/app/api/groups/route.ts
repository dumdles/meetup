import { getSessionUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { cleanPin, cleanText, handle, hashPin, issueToken, newSlug, readJson } from "@/lib/server";

// Create a group, with its creator as the first member and its organiser.
// If they're signed in, they're saved to their account straight away.
export const POST = handle(async (req: Request) => {
  const body = await readJson(req);
  const groupName = cleanText(body.groupName, "group name", 60)!;
  const name = cleanText(body.name, "name", 40)!;
  const pin = cleanPin(body.pin);
  const user = await getSessionUser(req);

  const { g, m } = await sql().begin(async (tx) => {
    const [g] = await tx`insert into groups (slug, name) values (${newSlug()}, ${groupName}) returning id, slug, name`;
    const [m] = await tx`
      insert into members (group_id, name, color, pin_hash, user_id)
      values (${g.id}, ${name}, 0, ${pin ? hashPin(pin) : null}, ${user?.id ?? null}) returning id, name, color`;
    await tx`update groups set created_by = ${m.id} where id = ${g.id}`;
    return { g, m };
  });
  const token = await issueToken(m.id);
  return Response.json({
    group: { slug: g.slug, name: g.name, organiserId: m.id },
    member: { id: m.id, name: m.name, color: m.color, hasPin: !!pin, hasAccount: !!user },
    token,
  });
});
