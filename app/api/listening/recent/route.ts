import { blockedAlbumKeys } from "../../../../lib/blocked-albums";
import { database } from "../../../../lib/db";
import {
  discogsCollection,
  isDiscogsCollectionUsername,
} from "../../../../lib/discogs-collection";
import { UpstreamError } from "../../../../lib/discogs";
import { listeningUsername } from "../../../../lib/listening-account";
import { recentListens, ListeningError } from "../../../../lib/listenbrainz";
import { session, sameOrigin } from "../../../../lib/session";
import { listeningRecommendations } from "../../../../lib/listening-recommendations";
import { availableMasterYears } from "../../../../lib/year-data";

function reply(body: object, status = 200, retry?: string) {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
  });
  if (retry) headers.set("Retry-After", retry);
  return Response.json(body, { status, headers });
}
export async function POST(request: Request) {
  if (!sameOrigin(request))
    return reply({ error: "Open Backspin to try again." }, 403);
  const account = await session();
  if (!account) return reply({ error: "Connect Discogs first." }, 401);
  const listener = listeningUsername(database(), account.userId);
  if (!listener)
    return reply(
      {
        error:
          "Connect ListenBrainz to use listening history for personalized picks.",
      },
      403,
    );
  const params = new URL(request.url).searchParams;
  const username = params.get("username"),
    online = params.get("catalogOnline");
  if (username !== null && !isDiscogsCollectionUsername(username))
    return reply({ error: "Enter a valid Discogs username." }, 400);
  if (online !== null && online !== "0" && online !== "1")
    return reply({ error: "Choose a valid catalog lookup setting." }, 400);
  try {
    const { plays, newestListen } = await recentListens(
      listener,
      request.signal,
    );
    const entries = plays.length
      ? (
          await discogsCollection(
            username ?? account.username,
            account.token,
            request.signal,
          )
        ).entries
      : [];
    const ids = [
      ...new Set(
        entries
          .map((e) => e.basic_information.master_id)
          .filter((id): id is number => !!id),
      ),
    ];
    const masters = Object.fromEntries(
      availableMasterYears(database(), ids).map((m) => [m.masterId, m.year]),
    );
    const result = await listeningRecommendations(
      entries,
      plays,
      { masters },
      account.token,
      request.signal,
      undefined,
      { fetchCatalogOnline: online !== "0" },
    );
    const blocked = new Set(blockedAlbumKeys(database(), account.userId));
    return reply({
      ...result,
      newestListen,
      onShelf: result.onShelf.filter((p) => !blocked.has(p.key)),
      recommended: result.recommended.filter((p) => !blocked.has(p.key)),
    });
  } catch (error) {
    request.signal.throwIfAborted();
    if (error instanceof ListeningError)
      return reply({ error: error.message }, error.status, error.retryAfter);
    if (error instanceof UpstreamError)
      return reply(
        { error: "Discogs couldn’t load the selected collection." },
        error.status,
      );
    return reply(
      {
        error: "Couldn’t finish loading listens and shelf matches. Try again.",
      },
      502,
    );
  }
}
