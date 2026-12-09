import { sql } from "@/lib/db";
import { cleanPin, cleanText, handle, hashPin, issueToken, newSlug, readJson } from "@/lib/server";

// Create a group, with its creator as the first member.
export const POST = handle(async (req: Request) => {
  const body = await readJson(req);
  const groupName = cleanText(body.groupName, "group name", 60)!;
  const name = cleanText(body.name, "name", 40)!;
  const pin = cleanPin(body.pin);

  const { g, m } = await sql().begin(async (tx) => {
    const [g] = await tx`insert into groups (slug, name) values (${newSlug()}, ${groupName}) returning id, slug, name`;
    const [m] = await tx`
      insert into members (group_id, name, color, pin_hash)
      values (${g.id}, ${name}, 0, ${pin ? hashPin(pin) : null}) returning id, name, color`;
    return { g, m };
  });
  const token = await issueToken(m.id);
  return Response.json({
    group: { slug: g.slug, name: g.name },
    member: { id: m.id, name: m.name, color: m.color, hasPin: !!pin },
    token,
  });
});
