import { getAuth } from "@/lib/auth";

// Better Auth's own routes: sign in/up/out, Google callback, sessions, password reset.
async function handler(req: Request) {
  const auth = getAuth();
  if (!auth) return Response.json({ error: "Accounts aren't set up on this server." }, { status: 404 });
  return auth.handler(req);
}

export { handler as GET, handler as POST };
