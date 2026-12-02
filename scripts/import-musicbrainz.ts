import Database from "better-sqlite3";
import { createReadStream } from "node:fs";
import { mkdtemp, rename, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { albumKey, artistKeys } from "../lib/album-matching";
import { musicBrainzIndexPath } from "../lib/musicbrainz-index";

const relations = z
  .array(
    z.object({
      url: z.object({ resource: z.string() }).optional(),
    }),
  )
  .nullish();

const group = z.object({
  id: z.uuid(),
  title: z.string(),
  "artist-credit": z.array(z.object({ name: z.string() })),
  "first-release-date": z.string().nullish(),
  genres: z
    .array(z.object({ id: z.uuid(), name: z.string(), count: z.number() }))
    .nullish(),
  relations,
});

const release = z.object({
  "release-group": z.object({ id: z.uuid() }),
  relations,
});

function catalogYear(date: string | null | undefined) {
  const year = date?.match(/^(\d{4})(?:-|$)/)?.[1];
  const number = Number(year);
  return number >= 1800 && number <= 2200 ? number : null;
}

function externalLinks(
  rows: z.infer<typeof relations>,
  provider: "discogs" | "spotify",
) {
  const pattern =
    provider === "discogs"
      ? /^https?:\/\/(?:www\.)?discogs\.com\/master\/(\d+)(?:[-/?#]|$)/
      : /^https?:\/\/open\.spotify\.com\/album\/([A-Za-z0-9]+)(?:[/?#]|$)/;
  return new Set(
    rows?.flatMap(({ url }) => {
      const id = url?.resource.match(pattern)?.[1];
      return id ? [id] : [];
    }),
  );
}

async function readRows<T>(
  file: string,
  schema: z.ZodType<T>,
  visit: (row: T) => void,
) {
  const input = file === "-" ? process.stdin : createReadStream(file);
  input.setEncoding("utf8");
  let line = 0;
  let remainder = "";
  function row(value: string) {
    line++;
    if (!value.trim()) return;
    try {
      visit(schema.parse(JSON.parse(value)));
    } catch (error) {
      throw new Error(`Could not import ${file} at line ${line}`, {
        cause: error,
      });
    }
  }
  for await (const chunk of input) {
    const rows = (remainder + chunk).split("\n");
    remainder = rows.pop()!;
    for (const value of rows) row(value);
  }
  if (remainder) row(remainder);
}

export async function importMusicBrainz(
  groups: string,
  output: string,
  date: string,
  releases?: string,
) {
  if (!/^\d{8}$/.test(date))
    throw new Error("Expected a snapshot date in YYYYMMDD format");
  if (groups === "-" && releases === "-")
    throw new Error("Only one input can be stdin");
  const temporary = await mkdtemp(join(dirname(output), ".musicbrainz-"));
  const file = join(temporary, "musicbrainz.sqlite");
  let db: Database.Database | undefined;
  try {
    const index = (db = new Database(file));
    index.exec(`
      PRAGMA journal_mode = OFF;
      PRAGMA synchronous = OFF;
      CREATE TABLE snapshot (date TEXT NOT NULL);
      CREATE TABLE release_groups (
        id TEXT PRIMARY KEY, album_key TEXT, year INTEGER, genres TEXT NOT NULL
      ) WITHOUT ROWID;
      CREATE TABLE links (
        provider TEXT NOT NULL, external_id TEXT NOT NULL, group_id TEXT NOT NULL,
        PRIMARY KEY (provider, external_id, group_id)
      ) WITHOUT ROWID;
      BEGIN;
    `);
    const insert = index.prepare(
      "INSERT INTO release_groups VALUES (?, ?, ?, ?)",
    );
    const link = index.prepare("INSERT OR IGNORE INTO links VALUES (?, ?, ?)");
    const hasGroup = index.prepare("SELECT 1 FROM release_groups WHERE id = ?");
    let count = 0;
    await readRows(groups, group, (row) => {
      const artists = row["artist-credit"].map(({ name }) => name);
      insert.run(
        row.id,
        row.title && artistKeys(artists).length
          ? albumKey(row.title, artists)
          : null,
        catalogYear(row["first-release-date"]),
        JSON.stringify(row.genres?.filter(({ count }) => count > 0) ?? []),
      );
      for (const id of externalLinks(row.relations, "discogs"))
        link.run("discogs", id, row.id);
      for (const id of externalLinks(row.relations, "spotify"))
        link.run("spotify", id, row.id);
      count++;
    });
    if (!count)
      throw new Error("The snapshot contains no MusicBrainz release groups");
    if (releases) {
      await readRows(releases, release, (row) => {
        const ids = externalLinks(row.relations, "spotify");
        const groupId = row["release-group"].id;
        if (ids.size && hasGroup.get(groupId)) {
          for (const id of ids) link.run("spotify", id, groupId);
        }
      });
    }
    index.exec(
      "CREATE INDEX release_groups_album_key ON release_groups(album_key); CREATE INDEX links_group ON links(group_id, provider); COMMIT;",
    );
    index.prepare("INSERT INTO snapshot VALUES (?)").run(date);
    if (index.pragma("integrity_check", { simple: true }) !== "ok") {
      throw new Error("MusicBrainz SQLite integrity check failed");
    }
    index.close();
    db = undefined;
    await rename(file, output);
    return count;
  } finally {
    db?.close();
    await rm(temporary, { recursive: true, force: true });
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [date, groups, output = musicBrainzIndexPath(), releases] =
    process.argv.slice(2);
  if (!date || !groups) {
    throw new Error(
      "Usage: import-musicbrainz YYYYMMDD release-groups.jsonl [output.sqlite] [releases.jsonl]",
    );
  }
  console.log(
    `Imported ${await importMusicBrainz(groups, output, date, releases)} MusicBrainz release groups`,
  );
}
