import { normalize } from "./album-matching";
import { snapshotMusicBrainzAlbum } from "./musicbrainz-index";
import type { RecentPick } from "./recent-recommendation";
import { unifiedCatalogAlbum } from "./unified-catalog";

const broadGenres = new Set([
  "alternative pop",
  "alternative rock",
  "blues",
  "classical",
  "country",
  "dance pop",
  "electronic",
  "experimental",
  "folk",
  "funk",
  "hard rock",
  "hip hop",
  "indie",
  "indie rock",
  "instrumental",
  "jazz",
  "metal",
  "pop",
  "pop rock",
  "punk",
  "reggae",
  "rock",
  "soul",
  "soundtrack",
]);

const equivalents = new Map([
  ["darkwave", "dark wave"],
  ["ethereal", "ethereal wave"],
  ["goth rock", "gothic rock"],
  ["r b", "rhythm and blues"],
]);

function genreKey(label: string) {
  const key = normalize(label);
  return equivalents.get(key) ?? key;
}

export function addMusicBrainzReasons(picks: RecentPick[]) {
  const sources = new Map<string, Set<string>>();
  return picks.map((pick) => {
    const record = pick.entry.basic_information;
    const album = snapshotMusicBrainzAlbum({
      title: record.title,
      artists: record.artists.map(({ name }) => name),
      discogsMasterId: record.master_id || undefined,
    });
    const specificGenres = album?.genres.filter(
      ({ name }) => !broadGenres.has(genreKey(name)),
    );
    if (!specificGenres?.length) return pick;

    const matches = pick.matches.map((match) => {
      const { play, connection } = match;
      let genres = sources.get(play.albumId);
      if (!genres) {
        const source = unifiedCatalogAlbum({
          title: play.album,
          artists: play.artists,
          releaseGroupId: play.releaseGroupId,
        }).musicBrainz;
        genres = new Set(source?.genres.map(({ name }) => genreKey(name)));
        sources.set(play.albumId, genres);
      }
      const alreadyExplained = new Set(
        (connection.kind === "style"
          ? connection.styles
          : connection.kind === "genre-era"
            ? connection.genres
            : []
        ).map(genreKey),
      );
      const musicBrainzGenres: string[] = [];
      for (const { name } of specificGenres) {
        const key = genreKey(name);
        if (genres.has(key) && !alreadyExplained.has(key)) {
          musicBrainzGenres.push(name);
          alreadyExplained.add(key);
        }
      }
      return musicBrainzGenres.length ? { ...match, musicBrainzGenres } : match;
    });
    return { ...pick, matches };
  });
}
