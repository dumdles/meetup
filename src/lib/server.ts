import "server-only";
import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import { sql } from "./db";
import type { Member, Outing } from "./outing";

// ---------- small helpers ----------

export class HttpError extends Error {
  constructor(public status: number, message: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}

export function fail(status: number, message: string, extra?: Record<string, unknown>): never {
  throw new HttpError(status, message, extra);
}

/** Wrap a route handler so thrown HttpErrors become JSON responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) {
        return Response.json({ error: e.message, ...e.extra }, { status: e.status });
      }
      console.error(e);
      return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {}
  fail(400, "Invalid request.");
}

export function cleanText(v: unknown, field: string, max: number, required = true): string | null {
  if (v === undefined || v === null || v === "") {
    if (required) fail(400, `Please enter a ${field}.`);
    return null;
  }
  if (typeof v !== "string") fail(400, `Invalid ${field}.`);
  const s = v.replace(/\s+/g, " ").trim();
  if (!s && required) fail(400, `Please enter a ${field}.`);
  if (s.length > max) fail(400, `The ${field} can be at most ${max} characters.`);
  return s || null;
}

export function cleanPin(v: unknown): string | null {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v !== "string" || !/^\d{4}$/.test(v)) fail(400, "The PIN must be 4 digits.");
  return v;
}

// ---------- ids, tokens and PINs ----------

const SLUG_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";

/** A short, hard-to-guess group code like "k7m2xq9pde". */
export function newSlug() {
  let s = "";
  for (let i = 0; i < 10; i++) s += SLUG_CHARS[randomInt(SLUG_CHARS.length)];
  return s;
}

export function newToken() {
  return randomBytes(24).toString("base64url");
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function hashPin(pin: string) {
  const salt = randomBytes(16);
  const key = scryptSync(pin, salt, 32);
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

export function checkPin(pin: string, stored: string) {
  const [saltHex, keyHex] = stored.split(":");
  const key = scryptSync(pin, Buffer.from(saltHex, "hex"), 32);
  return timingSafeEqual(key, Buffer.from(keyHex, "hex"));
}

export async function issueToken(memberId: string) {
  const token = newToken();
  await sql()`insert into member_tokens (token_hash, member_id) values (${hashToken(token)}, ${memberId})`;
  return token;
}

// ---------- lookups ----------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function checkUuid(id: string, what = "page") {
  if (!UUID.test(id)) fail(404, `That ${what} doesn't exist.`);
  return id;
}

export async function getGroupBySlug(slug: string) {
  if (!/^[a-z0-9]{6,20}$/.test(slug)) fail(404, "That group doesn't exist.");
  // The organiser is whoever created the group; if they left, the longest-standing member.
  const [g] = await sql()`
    select g.id, g.slug, g.name, coalesce(g.created_by, (
      select m.id from members m where m.group_id = g.id order by m.created_at, m.id limit 1
    )) as organiser_id
    from groups g where g.slug = ${slug}`;
  if (!g) fail(404, "That group doesn't exist.");
  return g as unknown as { id: string; slug: string; name: string; organiser_id: string | null };
}

/** Only the group's organiser may do this. */
export function requireOrganiser(group: { organiser_id: string | null }, member: { id: string }, action: string) {
  if (group.organiser_id !== member.id) fail(403, `Only the group's organiser can ${action}.`);
}

/** The member behind the request's token, who must belong to `groupId`. */
export async function requireMember(req: Request, groupId: string) {
  const token = req.headers.get("x-member-token");
  if (!token || token.length > 100) fail(401, "Please join the group first.");
  const [m] = await sql()`
    select m.id, m.name, m.group_id from member_tokens t
    join members m on m.id = t.member_id
    where t.token_hash = ${hashToken(token)}`;
  if (!m || m.group_id !== groupId) fail(401, "Please join the group first.");
  return { id: m.id as string, name: m.name as string };
}

export async function listMembers(groupId: string): Promise<Member[]> {
  const rows = await sql()`
    select id, name, color, pin_hash is not null as has_pin, user_id is not null as has_account
    from members where group_id = ${groupId} order by created_at`;
  return rows.map((r) => ({ id: r.id, name: r.name, color: r.color, hasPin: r.has_pin, hasAccount: r.has_account }));
}

type OutingRow = Record<string, unknown>;

export const outingColumns = () => sql()`
  o.id, o.title, o.notes, to_char(o.start_date, 'YYYY-MM-DD') as start_date,
  to_char(o.end_date, 'YYYY-MM-DD') as end_date, o.day_start, o.day_end, o.duration,
  o.timezone, o.created_by, o.final_start, o.final_end, o.locked_by`;

export function toOuting(r: OutingRow): Outing {
  return {
    id: r.id as string,
    title: r.title as string,
    notes: (r.notes as string | null) ?? null,
    startDate: r.start_date as string,
    endDate: r.end_date as string,
    dayStart: Number(r.day_start),
    dayEnd: Number(r.day_end),
    duration: Number(r.duration),
    timezone: r.timezone as string,
    createdBy: (r.created_by as string | null) ?? null,
    finalStart: (r.final_start as string | null) ?? null,
    finalEnd: (r.final_end as string | null) ?? null,
    lockedBy: (r.locked_by as string | null) ?? null,
  };
}

export async function getOuting(id: string) {
  checkUuid(id, "outing");
  const [r] = await sql()`
    select ${outingColumns()}, o.group_id, g.slug as group_slug, g.name as group_name
    from outings o join groups g on g.id = o.group_id where o.id = ${id}`;
  if (!r) fail(404, "That outing doesn't exist.");
  return {
    outing: toOuting(r),
    group: { id: r.group_id as string, slug: r.group_slug as string, name: r.group_name as string },
  };
}

/** Save a member to an account, unless that account already has someone in this group. */
export async function linkIfFree(groupId: string, memberId: string, userId: string) {
  try {
    const rows = await sql()`
      update members set user_id = ${userId}
      where id = ${memberId} and user_id is null
        and not exists (select 1 from members where group_id = ${groupId} and user_id = ${userId})
      returning id`;
    return rows.length > 0;
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return false; // linked from another device at the same moment
    throw e;
  }
}
