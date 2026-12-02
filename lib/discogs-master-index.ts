import { dirname, join } from "node:path";
import { albumKey } from "./album-matching";
import { catalogSnapshot } from "./catalog-snapshot";
import type { CatalogAlbum } from "./recent-recommendation";

export function masterIndexPath() {
  return (
    process.env.DISCOGS_MASTER_INDEX_PATH ||
    join(
      dirname(process.env.DATABASE_PATH || "./data/mystery.sqlite"),
      "discogs-masters.sqlite",
    )
  );
}

const openSnapshot = catalogSnapshot(masterIndexPath);

export function masterSnapshotDate() {
  return openSnapshot()?.date;
}

export function snapshotMasterYears(ids: number[]) {
  const current = openSnapshot();
  if (!current || !ids.length) return [];
  const rows: {
    masterId: number;
    year: number | null;
    albumKey: string | null;
  }[] = [];
  for (let offset = 0; offset < ids.length; offset += 500) {
    const batch = ids.slice(offset, offset + 500);
    const statement = current.db.prepare(
      "SELECT id AS masterId, year, album_key AS albumKey FROM masters WHERE id IN (" +
        batch.map(() => "?").join(",") +
        ")",
    );
    rows.push(...(statement.all(...batch) as typeof rows));
  }
  return rows.map((row) => ({
    ...row,
    source: "discogs-snapshot" as const,
    snapshotDate: current.date,
    expiresAt: null,
  }));
}

export function snapshotDiscogsMaster(
  title: string,
  artists: string[],
  masterId?: number,
): (CatalogAlbum & { masterId: number }) | null | undefined {
  const current = openSnapshot();
  if (!current) return;
  const rows = current.db
    .prepare(
      `SELECT id, year, genres, styles FROM masters
      WHERE ${masterId === undefined ? "album_key" : "id"} = ? LIMIT 2`,
    )
    .all(masterId ?? albumKey(title, artists)) as {
    id: number;
    year: number | null;
    genres: string;
    styles: string;
  }[];
  if (!rows.length) return;
  if (rows.length > 1) return null;
  const [row] = rows;
  return {
    masterId: row.id,
    year: row.year,
    genres: JSON.parse(row.genres),
    styles: JSON.parse(row.styles),
  };
}

export function snapshotCatalogAlbum(
  title: string,
  artists: string[],
  masterId?: number,
): CatalogAlbum | null | undefined {
  const master = snapshotDiscogsMaster(title, artists, masterId);
  if (!master) return master;
  const { year, genres, styles } = master;
  return { year, genres, styles };
}
