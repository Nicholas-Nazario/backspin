import { normalize } from "./album-matching";

export const genreMatchYearWindow = 5;

export type AlbumMetadata = {
  styles: string[];
  genres: string[];
  year: number | null;
};

export type Connection =
  | { kind: "album" }
  | { kind: "style"; styles: string[] }
  | { kind: "genre-era"; genres: string[] }
  | { kind: "artist"; artists: string[] };

export function connectionSources(albums: AlbumMetadata[]) {
  return {
    styles: new Set(albums.flatMap((album) => album.styles.map(normalize))),
    genres: new Set(albums.flatMap((album) => album.genres.map(normalize))),
    years: albums.flatMap(({ year }) => (year === null ? [] : [year])),
  };
}

export function albumConnection(
  record: AlbumMetadata,
  source: ReturnType<typeof connectionSources>,
  sharedArtists: string[],
  exact = false,
) {
  const sharedStyles = [
    ...new Set(
      record.styles.filter((style) => source.styles.has(normalize(style))),
    ),
  ];
  const sharedGenres = record.genres.filter((genre) =>
    source.genres.has(normalize(genre)),
  );
  const year = record.year;
  const nearbyYear =
    year === null
      ? undefined
      : source.years.find(
          (candidate) => Math.abs(year - candidate) <= genreMatchYearWindow,
        );
  const genreEra =
    nearbyYear !== undefined && sharedGenres.length
      ? { kind: "genre-era" as const, genres: sharedGenres }
      : null;
  const connection: Connection | null = exact
    ? { kind: "album" }
    : sharedStyles.length
      ? { kind: "style", styles: sharedStyles }
      : sharedArtists.length
        ? { kind: "artist", artists: sharedArtists }
        : genreEra;
  if (!connection) return null;

  return {
    connection,
    sharedStyles,
    sharedGenres,
    sourceYear: nearbyYear ?? source.years[0] ?? null,
    score: exact
      ? 5
      : 2 * Math.min(sharedStyles.length, 3) +
        (sharedArtists.length ? 1.5 : 0) +
        (genreEra ? 1 : 0) +
        (nearbyYear !== undefined ? 0.5 : 0),
  };
}

export function supportedConnectionScore(strongest: number, support: number) {
  return strongest + Math.min(strongest * 0.2, support * 0.1);
}
