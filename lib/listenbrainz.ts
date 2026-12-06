import { z } from "zod";
import { albumKey } from "./album-matching";
import { snapshotMusicBrainzAlbum } from "./musicbrainz-index";
import type { RecentPlay } from "./recent-recommendation";

const listenSchema = z.object({
  listened_at: z.number().int().positive().max(253402300799),
  track_metadata: z.object({
    artist_name: z.string(),
    track_name: z.string(),
    release_name: z.string().optional(),
    additional_info: z
      .object({
        release_mbid: z.string().nullish(),
        release_group_mbid: z.string().nullish(),
      })
      .nullish(),
    mbid_mapping: z
      .object({
        release_mbid: z.string().nullish(),
        release_group_mbid: z.string().nullish(),
      })
      .nullish(),
  }),
});
const pageSchema = z.object({
  payload: z.object({ listens: z.array(z.unknown()) }),
});
const mbid = (id?: string | null) => z.uuid().safeParse(id).data;

export class ListeningError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfter?: string,
  ) {
    super(message);
  }
}

async function requestListens(
  username: string,
  count: number,
  signal: AbortSignal,
  fetcher: typeof fetch,
  cursor?: number,
) {
  const url = new URL(
    "https://api.listenbrainz.org/1/user/" +
      encodeURIComponent(username) +
      "/listens",
  );
  url.searchParams.set("count", String(count));
  if (cursor) url.searchParams.set("max_ts", String(cursor));
  const response = await fetcher(url, {
    signal,
    cache: "no-store",
    headers: {
      "User-Agent":
        "Backspin/1.0 (https://github.com/Nicholas-Nazario/backspin)",
    },
  });
  if (response.status === 404)
    throw new ListeningError(
      "ListenBrainz couldn’t find that username. Check Connected Accounts.",
      404,
    );
  if (response.status === 429)
    throw new ListeningError(
      "ListenBrainz is limiting requests. Try again later.",
      429,
      response.headers.get("retry-after") ??
        response.headers.get("x-ratelimit-reset-in") ??
        undefined,
    );
  if (!response.ok)
    throw new ListeningError(
      "ListenBrainz is unavailable. Try again later.",
      502,
    );
  return {
    ...pageSchema.parse(await response.json()),
    limitReached: response.headers.get("x-ratelimit-remaining") === "0",
  };
}

export async function checkListeningUsername(
  username: string,
  signal: AbortSignal,
) {
  const budget = AbortSignal.any([signal, AbortSignal.timeout(15000)]);
  await requestListens(username, 1, budget, fetch);
}

export async function recentListens(
  username: string,
  signal: AbortSignal,
  fetcher = fetch,
) {
  const plays: RecentPlay[] = [];
  const seen = new Set<string>();
  const cutoff = Math.floor(Date.now() / 1000) - 30 * 86400;
  let newest: number | undefined;
  let cursor: number | undefined;
  const budget = AbortSignal.any([signal, AbortSignal.timeout(15000)]);
  for (let page = 0; page < 3; page++) {
    const { payload, limitReached } = await requestListens(
      username,
      50,
      budget,
      fetcher,
      cursor,
    );
    let oldest = Infinity;
    for (const raw of payload.listens) {
      const timestamp = z
        .object({ listened_at: listenSchema.shape.listened_at })
        .safeParse(raw);
      if (!timestamp.success) continue;
      const time = timestamp.data.listened_at;
      newest = Math.max(newest ?? 0, time);
      oldest = Math.min(oldest, time);
      const parsed = listenSchema.safeParse(raw);
      if (!parsed.success || time < cutoff) continue;
      const m = parsed.data.track_metadata;
      const title = m.release_name?.trim(),
        artist = m.artist_name.trim();
      if (!title || !artist) continue;
      const key = albumKey(title, [artist]);
      const event = JSON.stringify([
        time,
        key,
        m.track_name.trim().toLowerCase(),
      ]);
      if (seen.has(event)) continue;
      seen.add(event);
      const release =
        mbid(m.additional_info?.release_mbid) ??
        mbid(m.mbid_mapping?.release_mbid);
      const group =
        mbid(m.additional_info?.release_group_mbid) ??
        mbid(m.mbid_mapping?.release_group_mbid);
      const match = snapshotMusicBrainzAlbum({
        title,
        artists: [artist],
        releaseGroupId: group,
      });
      if (match === null) continue;
      const groupId = group ?? match?.id;
      const cover = release
        ? "release/" + release
        : groupId
          ? "release-group/" + groupId
          : undefined;
      plays.push({
        albumId: groupId ?? release ?? key,
        releaseGroupId: groupId,
        album: title,
        artists: [artist],
        playedAt: new Date(time * 1000).toISOString(),
        artworkUrl: cover
          ? "https://coverartarchive.org/" + cover + "/front-250"
          : undefined,
      });
    }
    if (
      payload.listens.length < 50 ||
      oldest <= cutoff ||
      !Number.isFinite(oldest) ||
      (cursor && oldest >= cursor) ||
      limitReached
    )
      break;
    cursor = oldest;
  }
  return {
    plays,
    newestListen: newest ? new Date(newest * 1000).toISOString() : null,
  };
}
