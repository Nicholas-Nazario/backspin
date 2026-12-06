import { type NextRequest, NextResponse } from "next/server";
import { UpstreamError } from "../../../../lib/discogs";
import { accountJson } from "../../../../lib/discogs-cache";
import {
  collectionPath,
  isDiscogsCollectionUsername,
} from "../../../../lib/discogs-collection";
import {
  cookieOptions,
  origin,
  publicCollectionCookie,
  sameOrigin,
  seal,
  readCollectionAccess,
} from "../../../../lib/session";

const maxAge = 8 * 3600;

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return new NextResponse("Forbidden", { status: 403 });
  const access = readCollectionAccess(
    req.cookies.get("mdj_session")?.value,
    req.cookies.get(publicCollectionCookie)?.value,
  );
  if (access?.purpose === "session")
    return NextResponse.redirect(origin(), 303);

  function redirect(result?: string) {
    const url = new URL(
      result && access?.purpose === "public-collection" ? "/settings" : "/",
      origin(),
    );
    if (result) url.searchParams.set("publicCollection", result);
    const response = NextResponse.redirect(url, 303);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  const form = await req.formData().catch(() => null);
  const input = form?.get("username");
  const username = typeof input === "string" ? input.trim() : "";
  if (!isDiscogsCollectionUsername(username)) return redirect("invalid");

  try {
    await accountJson(collectionPath(username, 1), undefined, {
      refresh: true,
      signal: req.signal,
    });
  } catch (error) {
    if (error instanceof UpstreamError && [403, 404].includes(error.status))
      return redirect("missing");
    return redirect("unavailable");
  }

  const response = redirect();
  response.cookies.set(
    publicCollectionCookie,
    seal({
      purpose: "public-collection",
      username,
      expires: Date.now() + maxAge * 1000,
    }),
    { ...cookieOptions, maxAge },
  );
  return response;
}
