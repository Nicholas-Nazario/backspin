import { albumKey } from "./album-matching";
import { originalYear, type Entry } from "./collection";
import { findDiscogsAlbum, type CatalogLookupOptions } from "./discogs-album";
import { UpstreamError, type Token } from "./discogs";
import {
  missingCatalogAlbums,
  recentRecommendations,
  type CatalogAlbum,
  type RecentPlay,
} from "./recent-recommendation";
import type { YearContext } from "./recommendation";
import { musicBrainzSnapshotDate } from "./musicbrainz-index";
import { genrePrevalence } from "./genre-prevalence";
import {
  genreLabelKey,
  prevalenceTier,
  sharedGenreLabels,
} from "./genre-labels";
import { addMusicBrainzReasons } from "./explore-musicbrainz-reasons";
import { unifiedCatalogAlbum } from "./unified-catalog";

export async function listeningRecommendations(
  entries: Entry[],
  plays: RecentPlay[],
  years: YearContext,
  token: Token | undefined,
  signal: AbortSignal,
  findAlbum?: typeof findDiscogsAlbum,
  catalogOptions?: CatalogLookupOptions,
) {
  const catalog = new Map<string, CatalogAlbum>();
  const hasMusicBrainz = !!musicBrainzSnapshotDate();
  let lookupOptions = catalogOptions;
  let warning: string | undefined;
  for (const play of missingCatalogAlbums(entries, plays)) {
    signal.throwIfAborted();
    const resolved = hasMusicBrainz
      ? unifiedCatalogAlbum({
          title: play.album,
          artists: play.artists,
          releaseGroupId: play.releaseGroupId,
        })
      : undefined;
    let album: CatalogAlbum | null = null;
    try {
      album = await (findAlbum ?? findDiscogsAlbum)(
        play.album,
        play.artists,
        token,
        signal,
        undefined,
        resolved
          ? {
              ...lookupOptions,
              snapshotMasterId: resolved.discogsMasterId,
              fetchCatalogOnline: resolved.musicBrainz
                ? false
                : lookupOptions?.fetchCatalogOnline,
            }
          : lookupOptions,
      );
    } catch (error) {
      signal.throwIfAborted();
      warning ??=
        error instanceof UpstreamError && error.status === 429
          ? "Discogs limited catalog requests. Some possible matches are missing."
          : "Discogs couldn’t finish the catalog search. Some possible matches are missing.";
      lookupOptions = { ...lookupOptions, fetchCatalogOnline: false };
    }
    if (resolved?.year != null) {
      album = {
        styles: album?.styles ?? resolved.discogs?.styles ?? [],
        genres: album?.genres ?? resolved.discogs?.genres ?? [],
        year: resolved.year,
      };
    }
    if (album) catalog.set(albumKey(play.album, play.artists), album);
  }
  const shelfYears = new Map<number, number>();
  if (hasMusicBrainz) {
    for (const entry of entries) {
      if (
        shelfYears.has(entry.id) ||
        originalYear(entry, years.masters).year !== null
      )
        continue;
      const record = entry.basic_information;
      const resolved = unifiedCatalogAlbum(
        {
          title: record.title,
          artists: record.artists.map(({ name }) => name),
          discogsMasterId: record.master_id || undefined,
        },
        {
          styles: record.styles ?? [],
          genres: record.genres ?? [],
          year: null,
        },
      );
      if (resolved.year !== null) shelfYears.set(entry.id, resolved.year);
    }
  }
  const { onShelf, recommended } = recentRecommendations(
    entries,
    plays,
    years,
    catalog,
    shelfYears,
  );
  const explained = hasMusicBrainz
    ? addMusicBrainzReasons(recommended)
    : recommended;
  const prevalence = genrePrevalence();
  return {
    onShelf,
    recommended: prevalence
      ? explained.map((pick) => ({
          ...pick,
          matches: pick.matches.map((match) => ({
            ...match,
            styleTier: match.sharedStyles.length
              ? Math.min(
                  ...match.sharedStyles.map((style) =>
                    prevalenceTier(genreLabelKey(style), prevalence),
                  ),
                )
              : undefined,
            genreLabels: sharedGenreLabels(
              match.sharedStyles,
              match.musicBrainzGenres ?? [],
              match.sharedGenres,
              prevalence,
            ),
          })),
        }))
      : explained,
    hasRecentPlays: plays.length > 0,
    warning,
  };
}
