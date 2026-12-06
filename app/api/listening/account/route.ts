import { database } from "../../../../lib/db";
import { setListeningUsername } from "../../../../lib/listening-account";
import { origin, sameOrigin, session } from "../../../../lib/session";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const account = await session();
  if (!account) return new Response("Connect Discogs first.", { status: 401 });
  const form = await req.formData();
  const disconnect = form.get("action") === "disconnect";
  const value = form.get("username");
  const username = typeof value === "string" ? value.trim() : "";
  const target = new URL("/settings/accounts", origin());
  if (
    !disconnect &&
    (!username ||
      username.length > 64 ||
      /[\p{Cc}/\\?#]/u.test(username) ||
      /^\.{1,2}$/.test(username))
  )
    target.searchParams.set("listening", "invalid");
  else {
    setListeningUsername(
      database(),
      account.userId,
      disconnect ? null : username,
    );
    target.searchParams.set(
      "listening",
      disconnect ? "disconnected" : "connected",
    );
  }
  return Response.redirect(target, 303);
}
