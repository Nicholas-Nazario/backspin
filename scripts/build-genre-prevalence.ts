import Database from "better-sqlite3";
import { existsSync } from "node:fs";
import { rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { genreLabelKey } from "../lib/genre-labels";

const directory = process.argv[2] ?? "data";
const discogs = join(directory, "discogs-masters.sqlite");
const musicBrainz = join(directory, "musicbrainz.sqlite");
const hasDiscogs = existsSync(discogs);
const hasMusicBrainz = existsSync(musicBrainz);
const db = new Database(":memory:");
const counts = new Map<string, number>();
let albums = 0;

function countAlbum(labels: Set<string>) {
  albums++;
  for (const key of labels) counts.set(key, (counts.get(key) ?? 0) + 1);
}

function addLabels(labels: Set<string>, json: string | null) {
  if (!json) return;
  for (const name of JSON.parse(json) as (string | { name: string })[]) {
    const key = genreLabelKey(typeof name === "string" ? name : name.name);
    if (key) labels.add(key);
  }
}

try {
  if (hasDiscogs)
    db.prepare("ATTACH DATABASE ? AS discogs").run(resolve(discogs));
  if (hasMusicBrainz)
    db.prepare("ATTACH DATABASE ? AS mb").run(resolve(musicBrainz));
  db.exec(
    "CREATE TEMP TABLE matched (master_id INTEGER PRIMARY KEY, group_id TEXT NOT NULL)",
  );
  if (hasDiscogs && hasMusicBrainz) {
    // Explicit links take precedence, followed by unique title and artist keys.
    db.exec(`
      INSERT INTO matched
      SELECT d.id, MIN(l.group_id)
      FROM mb.links l JOIN discogs.masters d ON d.id = CAST(l.external_id AS INTEGER)
      WHERE l.provider = 'discogs'
      GROUP BY d.id HAVING COUNT(*) = 1;

      INSERT INTO matched
      SELECT d.id, m.id
      FROM discogs.masters d JOIN mb.release_groups m ON m.album_key = d.album_key
      WHERE NOT EXISTS (
        SELECT 1 FROM mb.links l
        WHERE l.provider = 'discogs' AND l.external_id = CAST(d.id AS TEXT)
      ) AND NOT EXISTS (
        SELECT 1 FROM discogs.masters other WHERE other.album_key = d.album_key AND other.id <> d.id
      ) AND NOT EXISTS (
        SELECT 1 FROM mb.release_groups other WHERE other.album_key = m.album_key AND other.id <> m.id
      );
      CREATE INDEX matched_groups ON matched(group_id);
    `);
  }
  if (hasDiscogs) {
    const rows = db
      .prepare(
        `
      SELECT genres, styles FROM discogs.masters
      WHERE id NOT IN (SELECT master_id FROM matched)
    `,
      )
      .iterate() as Iterable<{ genres: string; styles: string }>;
    for (const row of rows) {
      const labels = new Set<string>();
      addLabels(labels, row.styles);
      addLabels(labels, row.genres);
      countAlbum(labels);
    }
  }
  if (hasMusicBrainz) {
    const query = hasDiscogs
      ? `SELECT m.id, m.genres, d.styles, d.genres AS discogsGenres
         FROM mb.release_groups m LEFT JOIN matched x ON x.group_id = m.id
         LEFT JOIN discogs.masters d ON d.id = x.master_id ORDER BY m.id`
      : `SELECT id, genres, NULL AS styles, NULL AS discogsGenres FROM mb.release_groups ORDER BY id`;
    const rows = db.prepare(query).iterate() as Iterable<{
      id: string;
      genres: string;
      styles: string | null;
      discogsGenres: string | null;
    }>;
    let current: string | undefined;
    let labels = new Set<string>();
    for (const row of rows) {
      if (row.id !== current) {
        if (current !== undefined) countAlbum(labels);
        current = row.id;
        labels = new Set();
        addLabels(labels, row.genres);
      }
      addLabels(labels, row.styles);
      addLabels(labels, row.discogsGenres);
    }
    if (current !== undefined) countAlbum(labels);
  }
  function date(schema: string) {
    return (
      db.prepare(`SELECT date FROM ${schema}.snapshot`).get() as {
        date: string;
      }
    ).date;
  }
  const output = join(directory, "genre-prevalence.json");
  const temporary = output + "." + process.pid;
  await writeFile(
    temporary,
    JSON.stringify({
      discogs: hasDiscogs ? date("discogs") : null,
      musicBrainz: hasMusicBrainz ? date("mb") : null,
      albums,
      counts: Object.fromEntries(counts),
    }) + "\n",
  );
  await rename(temporary, output);
  console.log(`Counted ${counts.size} labels across ${albums} albums`);
} finally {
  db.close();
}
