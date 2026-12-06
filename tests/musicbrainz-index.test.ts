import Database from "better-sqlite3";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { openDatabase } from "../lib/db";
import { albumKey } from "../lib/album-matching";
import {
  availableMasterYears,
  resolveMasterYear,
  resolveMissingMasterYears,
} from "../lib/year-data";
import { snapshotMusicBrainzAlbum } from "../lib/musicbrainz-index";
import { unifiedCatalogAlbum } from "../lib/unified-catalog";
import { listeningRecommendations } from "../lib/listening-recommendations";
import { importMusicBrainz } from "../scripts/import-musicbrainz";

const groupId = "2995fa9d-1549-4b8b-9dbc-2250db9ad683";
const otherId = "3aff1373-38d0-4c5c-acdb-96212c3b6120";
const genre = {
  id: "2cdcecfe-3e7c-4055-ab34-78eceabe4d9b",
  name: "ambient pop",
  count: 2,
};

test("the local catalog joins provider IDs, skips ambiguous names, and fills missing years", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "backspin-musicbrainz-"));
  const groups = join(dir, "groups.jsonl");
  const releases = join(dir, "releases.jsonl");
  const index = join(dir, "musicbrainz.sqlite");
  const oldMusicBrainz = process.env.MUSICBRAINZ_INDEX_PATH;
  const oldDiscogs = process.env.DISCOGS_MASTER_INDEX_PATH;
  process.env.MUSICBRAINZ_INDEX_PATH = index;
  const discogsIndex = join(dir, "discogs.sqlite");
  process.env.DISCOGS_MASTER_INDEX_PATH = discogsIndex;
  t.after(async () => {
    if (oldMusicBrainz === undefined) delete process.env.MUSICBRAINZ_INDEX_PATH;
    else process.env.MUSICBRAINZ_INDEX_PATH = oldMusicBrainz;
    if (oldDiscogs === undefined) delete process.env.DISCOGS_MASTER_INDEX_PATH;
    else process.env.DISCOGS_MASTER_INDEX_PATH = oldDiscogs;
    await rm(dir, { recursive: true, force: true });
  });

  const identity = { title: "Echoes", artists: ["Example"] };
  assert.equal(snapshotMusicBrainzAlbum(identity), undefined);
  const base = {
    title: identity.title,
    "artist-credit": [{ name: "Example" }],
    "first-release-date": "1999-02-01",
    genres: [genre, { ...genre, name: "removed", count: 0 }],
  };
  await writeFile(
    groups,
    [
      {
        ...base,
        id: groupId,
        relations: [{ url: { resource: "https://www.discogs.com/master/9" } }],
      },
      {
        ...base,
        id: otherId,
        "first-release-date": null,
        relations: [{ url: { resource: "https://www.discogs.com/master/15" } }],
      },
      {
        ...base,
        id: "65f46097-b244-4e90-b010-c45e987eaca3",
        title: "Another record",
        relations: [{ url: { resource: "https://www.discogs.com/master/11" } }],
      },
    ]
      .map((row) => JSON.stringify(row))
      .join("\n"),
  );
  await writeFile(
    releases,
    JSON.stringify({
      "release-group": { id: groupId },
      relations: ["ExampleRelease", "DeluxeRelease"].map((id) => ({
        url: { resource: `https://open.spotify.com/album/${id}` },
      })),
    }),
  );
  assert.equal(await importMusicBrainz(groups, index, "20261125", releases), 3);

  assert.equal(snapshotMusicBrainzAlbum(identity), null);
  const spotify = { ...identity, spotifyAlbumId: "ExampleRelease" };
  const deluxe = { ...identity, spotifyAlbumId: "DeluxeRelease" };
  const resolved = unifiedCatalogAlbum(spotify);
  assert.equal(resolved.identity, unifiedCatalogAlbum(deluxe).identity);
  assert.equal(resolved.discogsMasterId, 9);
  assert.equal(resolved.musicBrainz?.match, "provider-link");
  assert.deepEqual(resolved.musicBrainz?.genres, [genre]);
  assert.equal(resolved.year, 1999);
  assert.equal(resolved.yearSource, "musicbrainz");

  const discogs = unifiedCatalogAlbum(
    { ...identity, discogsMasterId: 9 },
    {
      year: 2001,
      styles: ["Ambient"],
      genres: ["Electronic"],
    },
  );
  assert.equal(discogs.identity, resolved.identity);
  assert.equal(discogs.year, 2001);
  assert.equal(discogs.yearSource, "discogs");
  assert.deepEqual(discogs.discogs?.styles, ["Ambient"]);
  assert.deepEqual(discogs.musicBrainz?.genres, [genre]);

  const results = await listeningRecommendations(
    [
      {
        id: 1,
        instance_id: 1,
        basic_information: {
          title: "Another record",
          artists: [{ name: "Example" }],
        },
      },
    ],
    [
      {
        albumId: groupId,
        releaseGroupId: groupId,
        album: "Echoes",
        artists: ["Example"],
        playedAt: "2026-11-28T12:00:00Z",
      },
    ],
    { masters: {} },
    { key: "fixture", secret: "fixture" },
    new AbortController().signal,
    undefined,
    { fetchCatalogOnline: true },
  );
  assert.equal(results.recommended[0].matches[0].sourceYear, 1999);
  assert.equal(results.recommended[0].matches[0].connection.kind, "artist");
  assert.deepEqual(results.recommended[0].matches[0].musicBrainzGenres, [
    "ambient pop",
  ]);
  assert.equal(results.warning, undefined);

  await writeFile(groups, "invalid JSON");
  await assert.rejects(
    importMusicBrainz(groups, index, "20261128"),
    /at line 1/,
  );
  assert.equal(unifiedCatalogAlbum(spotify).year, 1999);

  const db = new Database(discogsIndex);
  db.exec(`
    CREATE TABLE snapshot (date TEXT NOT NULL);
    INSERT INTO snapshot VALUES ('20261101');
    CREATE TABLE masters (
      id INTEGER PRIMARY KEY, year INTEGER, genres TEXT, styles TEXT, album_key TEXT
    );
    INSERT INTO masters VALUES (9, 2001, '["Electronic"]', '["Ambient"]', 'another-title');
    INSERT INTO masters VALUES (13, NULL, '[]', '[]', NULL);
  `);
  db.prepare("INSERT INTO masters VALUES (12, NULL, '[]', '[]', ?)").run(
    albumKey("Another record", ["Example"]),
  );
  db.close();
  const bridged = unifiedCatalogAlbum(spotify);
  assert.equal(bridged.year, 2001);
  assert.equal(bridged.yearSource, "discogs");
  assert.deepEqual(bridged.discogs?.styles, ["Ambient"]);
  const cache = openDatabase(":memory:");
  t.after(() => cache.close());
  await resolveMasterYear(cache, 11, async () => 2010);
  const ids = [9, 11, 12, 13, 15, 14];
  const read = availableMasterYears(cache, ids);
  assert.deepEqual(
    read.map(({ masterId, year, source }) => [masterId, year, source]),
    [
      [9, 2001, "discogs-snapshot"],
      [11, 1999, "musicbrainz-snapshot"],
      [12, 1999, "musicbrainz-snapshot"],
      [13, null, "discogs-snapshot"],
      [15, null, "musicbrainz-snapshot"],
    ],
  );
  const fetched: number[] = [];
  const lookup = await resolveMissingMasterYears(
    cache,
    ids,
    async (id) => {
      fetched.push(id);
      return 2004;
    },
    new AbortController().signal,
  );
  assert.deepEqual(fetched, [14]);
  assert.equal(lookup.years.at(-1)?.year, 2004);
});
