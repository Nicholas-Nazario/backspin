import { dirname, join } from "node:path";
import { albumKey, artistKeys } from "./album-matching";
import { catalogSnapshot } from "./catalog-snapshot";

export function musicBrainzIndexPath() {
  return (
    process.env.MUSICBRAINZ_INDEX_PATH ||
    join(
      dirname(process.env.DATABASE_PATH || "./data/mystery.sqlite"),
      "musicbrainz.sqlite",
    )
  );
}

const openSnapshot = catalogSnapshot(musicBrainzIndexPath);

export function musicBrainzSnapshotDate() {
  return openSnapshot()?.date;
}

export type MusicBrainzGenre = { id: string; name: string; count: number };

type CatalogIdentity = {
  title: string;
  artists: string[];
  discogsMasterId?: number;
  spotifyAlbumId?: string;
  releaseGroupId?: string;
};

function findReleaseGroup(
  discogsMasterId: number | undefined,
  spotifyAlbumId: string | undefined,
  fallbackKey: string | null | undefined,
  releaseGroupId?: string,
) {
  const snapshot = openSnapshot();
  if (!snapshot) return;
  const { db, date } = snapshot;
  const linked = db
    .prepare(
      `SELECT DISTINCT group_id AS id FROM links
     WHERE (provider = 'discogs' AND external_id = ?)
        OR (provider = 'spotify' AND external_id = ?)
     LIMIT 2`,
    )
    .all(discogsMasterId?.toString() ?? null, spotifyAlbumId ?? null) as {
    id: string;
  }[];
  if (linked.length > 1) return null;
  if (releaseGroupId && linked.length && linked[0].id !== releaseGroupId)
    return null;
  const byLink = !!releaseGroupId || linked.length === 1;
  if (!byLink && !fallbackKey) return;
  const rows = (
    byLink
      ? db
          .prepare("SELECT id, year, genres FROM release_groups WHERE id = ?")
          .all(releaseGroupId ?? linked[0].id)
      : db
          .prepare(
            "SELECT id, year, genres FROM release_groups WHERE album_key = ? LIMIT 2",
          )
          .all(fallbackKey)
  ) as {
    id: string;
    year: number | null;
    genres: string;
  }[];
  if (rows.length > 1) return null;
  const [row] = rows;
  if (!row) return;
  return { db, date, row, byLink };
}

export function snapshotMusicBrainzMasterYear(
  masterId: number,
  fallbackKey?: string | null,
) {
  const match = findReleaseGroup(masterId, undefined, fallbackKey);
  if (!match) return;
  return {
    masterId,
    year: match.row.year,
    source: "musicbrainz-snapshot" as const,
    snapshotDate: match.date,
    expiresAt: null,
  };
}

export function snapshotMusicBrainzAlbum(identity: CatalogIdentity) {
  const { title, artists, discogsMasterId, spotifyAlbumId } = identity;
  const fallbackKey =
    title.trim() && artistKeys(artists).length
      ? albumKey(title, artists)
      : undefined;
  const match = findReleaseGroup(
    discogsMasterId,
    spotifyAlbumId,
    fallbackKey,
    identity.releaseGroupId,
  );
  if (!match) return match === null ? null : undefined;
  const { db, date, row, byLink } = match;
  const discogs = db
    .prepare(
      "SELECT external_id AS id FROM links WHERE provider = 'discogs' AND group_id = ? LIMIT 2",
    )
    .all(row.id) as { id: string }[];
  return {
    id: row.id,
    discogsMasterId: discogs.length === 1 ? Number(discogs[0].id) : undefined,
    year: row.year,
    genres: JSON.parse(row.genres) as MusicBrainzGenre[],
    match: byLink ? ("provider-link" as const) : ("title-artist" as const),
    snapshotDate: date,
  };
}
