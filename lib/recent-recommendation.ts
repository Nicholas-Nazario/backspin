import { albumKey, artistKey, artistKeys } from "./album-matching";
import { originalYear, workKey, type Entry } from "./collection";
import type { YearContext } from "./recommendation";

import {
  albumConnection,
  connectionSources,
  supportedConnectionScore,
  type AlbumMetadata,
  type Connection,
} from "./album-connections";

export { genreMatchYearWindow } from "./album-connections";
const recencyHalfWeightDays = 3;

export type RecentPlay = {
  albumId: string;
  releaseGroupId?: string;
  album: string;
  artists: string[];
  playedAt: string;
  artworkUrl?: string;
};

type AlbumMatch = {
  entry: Entry;
  play: RecentPlay;
  connection: Connection;
  sharedStyles: string[];
  sharedGenres: string[];
  score: number;
  sourceYear: number | null;
  recordYear: number | null;
};

export type ShelfPick = {
  key: string;
  entry: Entry;
  year: number | null;
};

export type RecentPick = ShelfPick & {
  matches: (Pick<
    AlbumMatch,
    "play" | "connection" | "sourceYear" | "sharedStyles" | "sharedGenres"
  > & {
    musicBrainzGenres?: string[];
    genreLabels?: string[];
    styleTier?: number;
  })[];
};

export type CatalogAlbum = AlbumMetadata;

export function missingCatalogAlbums(entries: Entry[], plays: RecentPlay[]) {
  const owned = new Set(
    entries.map(({ basic_information: record }) =>
      albumKey(
        record.title,
        record.artists.map(({ name }) => name),
      ),
    ),
  );
  const missing = new Map<string, RecentPlay>();
  for (const play of plays) {
    const key = albumKey(play.album, play.artists);
    if (!owned.has(key) && !missing.has(key) && artistKeys(play.artists).length)
      missing.set(key, play);
  }
  return [...missing.values()];
}

export function recentRecommendations(
  entries: Entry[],
  plays: RecentPlay[],
  years: YearContext,
  catalog: ReadonlyMap<string, CatalogAlbum> = new Map(),
  shelfYears?: ReadonlyMap<number, number>,
) {
  const albums = new Map<string, { play: RecentPlay; count: number }>();
  for (const play of [...plays].sort(
    (a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt),
  )) {
    const key = albumKey(play.album, play.artists);
    const album = albums.get(key);
    if (album) album.count++;
    else albums.set(key, { play, count: 1 });
  }

  const records = entries.map((entry) => ({
    entry,
    key: workKey(entry),
    album: albumKey(
      entry.basic_information.title,
      entry.basic_information.artists.map(({ name }) => name),
    ),
    artists: entry.basic_information.artists.map(({ name }) => artistKey(name)),
    styles: entry.basic_information.styles ?? [],
    genres: entry.basic_information.genres ?? [],
    year:
      originalYear(entry, years.masters).year ??
      shelfYears?.get(entry.id) ??
      null,
  }));
  const newest = Date.parse(albums.values().next().value?.play.playedAt ?? "");
  const matchesByWork = new Map<string, AlbumMatch[]>();

  for (const [key, { play, count }] of albums) {
    const artists = artistKeys(play.artists);
    const seeds = artists.length
      ? records.filter((record) => record.album === key)
      : [];
    const seedKeys = new Set(seeds.map((record) => record.key));
    const metadata = seeds.length
      ? seeds
      : [catalog.get(key)].filter((album) => album !== undefined);
    const source = connectionSources(metadata);
    const days = (newest - Date.parse(play.playedAt)) / 86400000;
    const weight =
      (1 + 0.1 * Math.min(count - 1, 2)) / (1 + days / recencyHalfWeightDays);
    const albumMatches = new Map<string, AlbumMatch>();

    for (const record of records) {
      const sharedArtists = play.artists.filter((name) => {
        const key = artistKey(name);
        return artists.includes(key) && record.artists.includes(key);
      });
      const match = albumConnection(
        record,
        source,
        sharedArtists,
        seedKeys.has(record.key),
      );
      if (!match) continue;
      const score = weight * match.score;
      const previous = albumMatches.get(record.key);
      if (!previous || score > previous.score) {
        albumMatches.set(record.key, {
          entry: record.entry,
          play,
          ...match,
          score,
          recordYear: record.year,
        });
      }
    }

    for (const [key, match] of albumMatches) {
      const matches = matchesByWork.get(key);
      if (matches) matches.push(match);
      else matchesByWork.set(key, [match]);
    }
  }

  const onShelf: ShelfPick[] = [];
  const ranked: { pick: RecentPick; score: number }[] = [];
  for (const [key, matches] of matchesByWork) {
    matches.sort((a, b) => b.score - a.score);
    const exact = matches.find((match) => match.connection.kind === "album");
    if (exact) {
      onShelf.push({ key, entry: exact.entry, year: exact.recordYear });
      continue;
    }
    const [strongest, ...supporting] = matches;
    const support = supporting.reduce((sum, match) => sum + match.score, 0);
    // Keep the strongest link decisive and limit the contribution of weaker evidence.
    const score = supportedConnectionScore(strongest.score, support);
    ranked.push({
      pick: {
        key,
        entry: strongest.entry,
        year: strongest.recordYear,
        matches: matches.map(
          ({ play, connection, sourceYear, sharedStyles, sharedGenres }) => ({
            play,
            connection,
            sourceYear,
            sharedStyles,
            sharedGenres,
          }),
        ),
      },
      score,
    });
  }

  return {
    onShelf,
    recommended: ranked
      .sort((a, b) => b.score - a.score)
      .map(({ pick }) => pick),
  };
}
