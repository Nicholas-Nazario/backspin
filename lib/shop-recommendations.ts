import type { Connection } from "./album-connections";
import { albumKey, artistKeys } from "./album-matching";
import type { Entry } from "./collection";
import { UpstreamError } from "./discogs";
import { discogsPressingAvailability } from "./discogs-offers";
import { findVinylPressings } from "./discogs-vinyl-pressing";
import {
  collectionShopCandidates,
  shopOwnership,
} from "./shop-collection-candidates";
import type { RecentPlay } from "./recent-recommendation";
import { shopPickLimit } from "./shop-limits";

const lookupLimit = 8;
const marketplaceCheckLimit = 8;
const pressingsPerAlbum = 2;

type ShopPageRequest = { offset?: number; limit?: number };

export async function shopRecommendations(
  entries: Entry[],
  plays: RecentPlay[],
  signal: AbortSignal,
  page: ShopPageRequest = {},
  findPressings = findVinylPressings,
  checkAvailability = discogsPressingAvailability,
) {
  const albums = new Map<string, { play: RecentPlay; count: number }>();
  for (const play of plays) {
    if (!artistKeys(play.artists).length) continue;
    const key = albumKey(play.album, play.artists);
    const prior = albums.get(key);
    if (prior) {
      prior.count++;
      if (play.playedAt > prior.play.playedAt) prior.play = play;
    } else {
      albums.set(key, { play, count: 1 });
    }
  }

  const candidates = [...albums.values()]
    .sort(
      (a, b) =>
        b.count - a.count || b.play.playedAt.localeCompare(a.play.playedAt),
    )
    .map(({ play, count }) => ({
      title: play.album,
      artists: play.artists,
      reason: { kind: "recent" as const, count },
      resolvePressings: () => findPressings(play.album, play.artists, signal),
    }));
  return findShopPicks(
    entries,
    candidates,
    signal,
    checkAvailability,
    plays.length ? "no-matches" : "no-recent-plays",
    page,
  );
}

export async function collectionShopRecommendations(
  entries: Entry[],
  signal: AbortSignal,
  page: ShopPageRequest = {},
  findCandidates = collectionShopCandidates,
  checkAvailability = discogsPressingAvailability,
) {
  const candidates = await findCandidates(entries, signal);
  return findShopPicks(
    entries,
    candidates,
    signal,
    checkAvailability,
    entries.length ? "no-matches" : "empty-collection",
    page,
  );
}

export type ShopMode = "recent" | "recommendations";

type Candidate = {
  title: string;
  artists: string[];
  reason:
    | { kind: "recent"; count: number }
    | {
        kind: "collection";
        connection: Exclude<Connection, { kind: "album" }>;
        shelfTitle: string;
      };
  resolvePressings: () =>
    | ReturnType<typeof findVinylPressings>
    | Awaited<ReturnType<typeof findVinylPressings>>;
};

async function findShopPicks(
  entries: Entry[],
  candidates: Candidate[],
  signal: AbortSignal,
  checkAvailability: typeof discogsPressingAvailability,
  emptyReason: "no-matches" | "no-recent-plays" | "empty-collection",
  { offset = 0, limit = shopPickLimit }: ShopPageRequest,
) {
  const owned = shopOwnership(entries);
  const unowned = candidates.filter(({ title }) => !owned.hasTitle(title));
  const end = Math.min(unowned.length, offset + lookupLimit);
  let index = offset;
  const picks = [];
  let warning: string | undefined;
  const pickedMasters = new Set<number>();
  const checkedPressings = new Set<number>();
  const pickedArtists = new Set<string>();

  for (; index < end; index++) {
    signal.throwIfAborted();
    if (picks.length >= limit || checkedPressings.size >= marketplaceCheckLimit)
      break;
    const { title, artists, reason, resolvePressings } = unowned[index];
    const artist = artistKeys(artists)[0];
    if (reason.kind === "collection" && pickedArtists.has(artist)) continue;
    try {
      const pressings = await resolvePressings();
      if (pressings.some(owned.hasPressing)) continue;
      const unchecked = pressings
        .filter(
          ({ id, master_id }) =>
            !checkedPressings.has(id) &&
            (!master_id || !pickedMasters.has(master_id)),
        )
        .slice(0, pressingsPerAlbum);
      if (unchecked.length > marketplaceCheckLimit - checkedPressings.size)
        break;

      for (const pressing of unchecked) {
        checkedPressings.add(pressing.id);
        const availability = await checkAvailability(pressing.id, signal);
        if (!availability) continue;

        if (pressing.master_id) pickedMasters.add(pressing.master_id);
        pickedArtists.add(artist);
        picks.push({
          id: pressing.id,
          title,
          artists,
          reason,
          country: pressing.country,
          year: pressing.year,
          formats: pressing.format,
          artworkUrl: [pressing.cover_image, pressing.thumb].find((url) =>
            url?.startsWith("https://"),
          ),
          ...availability,
          discogsUrl: `https://www.discogs.com/sell/release/${pressing.id}`,
        });
        break;
      }
    } catch (error) {
      signal.throwIfAborted();
      if (!picks.length) throw error;
      warning =
        error instanceof UpstreamError && error.status === 429
          ? "Discogs limited further pressing lookups. Showing the matches already found."
          : "Discogs couldn’t finish checking pressings. Showing the matches already found.";
      break;
    }
  }
  return {
    picks,
    warning,
    emptyReason,
    nextOffset: index < unowned.length ? index : null,
  };
}

export type ShopRecommendations = Awaited<
  ReturnType<typeof shopRecommendations>
>;
