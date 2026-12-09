import type { NextRequest } from "next/server";
import { UpstreamError } from "../../../lib/discogs";
import {
  discogsCollection,
  isDiscogsCollectionUsername,
} from "../../../lib/discogs-collection";
import { ListeningError, recentListens } from "../../../lib/listenbrainz";
import {
  guestListeningCookie,
  readListeningSource,
} from "../../../lib/listening-source";
import {
  publicCollectionCookie,
  readCollectionAccess,
} from "../../../lib/session";
import { shopPickLimit } from "../../../lib/shop-limits";
import {
  collectionShopRecommendations,
  shopRecommendations,
} from "../../../lib/shop-recommendations";

function reply(body: object, status = 200, retryAfter?: string) {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
  });
  if (retryAfter) headers.set("Retry-After", retryAfter);
  return Response.json(body, { status, headers });
}

export async function GET(req: NextRequest) {
  const access = readCollectionAccess(
    req.cookies.get("mdj_session")?.value,
    req.cookies.get(publicCollectionCookie)?.value,
  );
  if (!access)
    return reply({ error: "Choose a Discogs collection first." }, 401);
  const mode = req.nextUrl.searchParams.get("mode") ?? "recent";
  if (mode !== "recent" && mode !== "recommendations")
    return reply({ error: "Choose a valid way to find vinyl." }, 400);
  const listener =
    mode === "recent"
      ? readListeningSource(
          access.userId,
          req.cookies.get(guestListeningCookie)?.value,
        )
      : undefined;
  if (mode === "recent" && !listener)
    return reply(
      { error: "Connect ListenBrainz to get picks from recent plays." },
      403,
    );
  const rawOffset = req.nextUrl.searchParams.get("offset") ?? "0";
  const offset = Number(rawOffset);
  if (!/^\d+$/.test(rawOffset) || !Number.isSafeInteger(offset) || offset > 150)
    return reply({ error: "Choose a valid page of Shop picks." }, 400);
  const rawLimit =
    req.nextUrl.searchParams.get("limit") ?? String(shopPickLimit);
  const limit = Number(rawLimit);
  if (
    !/^\d+$/.test(rawLimit) ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > shopPickLimit
  )
    return reply({ error: "Choose a valid number of Shop picks." }, 400);
  const username = req.nextUrl.searchParams.get("username");
  if (username !== null && !isDiscogsCollectionUsername(username))
    return reply({ error: "Enter a valid Discogs username." }, 400);

  try {
    const plays = listener
      ? (await recentListens(listener, req.signal)).plays
      : [];
    const { entries } =
      mode === "recommendations" || plays.length
        ? await discogsCollection(
            access.token && username ? username : access.username,
            access.token,
            req.signal,
          )
        : { entries: [] };
    return reply(
      mode === "recent"
        ? await shopRecommendations(entries, plays, req.signal, {
            offset,
            limit,
          })
        : await collectionShopRecommendations(entries, req.signal, {
            offset,
            limit,
          }),
    );
  } catch (error) {
    req.signal.throwIfAborted();
    if (error instanceof ListeningError)
      return reply({ error: error.message }, error.status, error.retryAfter);
    if (error instanceof UpstreamError && error.status === 429)
      return reply(
        { error: "Discogs is limiting requests. Try again shortly." },
        429,
        String(error.retryAfter),
      );
    return reply(
      {
        error:
          "Couldn’t finish checking the collection and vinyl pressings. Try again.",
      },
      502,
    );
  }
}
