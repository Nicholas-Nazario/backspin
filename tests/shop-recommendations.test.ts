import assert from "node:assert/strict";
import test from "node:test";
import {
  collectionShopRecommendations,
  shopRecommendations,
} from "../lib/shop-recommendations";
import { collectionShopCandidates } from "../lib/shop-collection-candidates";
import { findVinylPressings } from "../lib/discogs-vinyl-pressing";
import { resetScheduler } from "../lib/discogs";

const shelf = [
  {
    id: 11,
    instance_id: 1,
    basic_information: {
      title: "Original Album",
      master_id: 51,
      artists: [{ name: "Fixture Artist" }],
    },
  },
];

function play(album: string, date: string) {
  return {
    albumId: album,
    album,
    artists: ["Fixture Artist"],
    playedAt: `2026-12-${date}T10:00:00Z`,
  };
}

function pressing(title: string, id: number, master_id: number) {
  return {
    id,
    title: "Fixture Artist - " + title,
    master_id,
    type: "release" as const,
    format: ["Vinyl", "LP"],
  };
}

test("Shop ranks recent unowned albums by play count and excludes owned editions and masters", async () => {
  const played = [
    play("Original Album (Deluxe Edition)", "08"),
    play("Alias of Owned Album", "08"),
    play("Recent Album", "08"),
    play("Repeat Album", "07"),
    play("Repeat Album", "06"),
    play("No Vinyl", "08"),
    play("No Copies", "08"),
  ];
  const attempted: string[] = [];
  const checked: number[] = [];
  const result = await shopRecommendations(
    shelf,
    played,
    new AbortController().signal,
    {},
    async (title) => {
      attempted.push(title);
      if (title === "No Vinyl") return [];
      if (title === "Alias of Owned Album") return [pressing(title, 71, 51)];
      if (title === "Repeat Album")
        return [pressing(title, 70, 52), pressing(title, 72, 52)];
      if (title === "No Copies") return [pressing(title, 74, 54)];
      return [pressing(title, 73, 53)];
    },
    async (id) => {
      checked.push(id);
      return id === 70 || id === 74
        ? null
        : {
            copiesForSale: 1,
            lowestAskingPrice: { value: 57, currency: "USD" },
          };
    },
  );
  assert.deepEqual(checked, [70, 72, 73, 74]);
  assert.ok(!attempted.includes("Original Album (Deluxe Edition)"));
  assert.deepEqual(
    result.picks.map(({ title, reason }) => [title, reason.count]),
    [
      ["Repeat Album", 2],
      ["Recent Album", 1],
    ],
  );
  assert.deepEqual(result.picks[0].lowestAskingPrice, {
    value: 57,
    currency: "USD",
  });
  assert.equal(result.picks[0].copiesForSale, 1);
  assert.equal(
    result.picks[0].discogsUrl,
    "https://www.discogs.com/sell/release/72",
  );
});

test("Pressing search skips non-vinyl and ambiguous master matches", async (t) => {
  for (const name of ["DISCOGS_CONSUMER_KEY", "DISCOGS_CONSUMER_SECRET"]) {
    const previous = process.env[name];
    process.env[name] = "fixture";
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
  t.after(resetScheduler);

  const vinyl = pressing("Album", 12, 61);
  const results = [
    { ...vinyl, id: 13, format: ["CD"] },
    { ...vinyl, id: 14, title: "Other Artist - Album" },
    vinyl,
  ];
  const lookup = () =>
    findVinylPressings(
      "Album",
      ["Fixture Artist"],
      new AbortController().signal,
      async (input) => {
        const url = new URL(String(input));
        assert.equal(url.pathname, "/database/search");
        assert.equal(url.searchParams.get("format"), "Vinyl");
        return Response.json({ results });
      },
    );
  assert.deepEqual(await lookup(), [vinyl]);
  resetScheduler();
  results.push({ ...vinyl, id: 15, master_id: 62 });
  assert.deepEqual(await lookup(), []);
});

test("Shop recommendations explain shelf connections and keep artists distinct", async () => {
  const entries = [
    {
      ...shelf[0],
      basic_information: {
        ...shelf[0].basic_information,
        styles: ["Jazz-Funk"],
      },
    },
  ];
  const { signal } = new AbortController();
  const catalog = (
    title: string,
    id: number,
    master: number,
    artist: string,
    style: string[],
  ) => ({ ...pressing(title, id, master), title, artist, style });
  const checked: number[] = [];
  const result = await collectionShopRecommendations(
    entries,
    signal,
    {},
    (collection, signal) =>
      collectionShopCandidates(
        collection,
        signal,
        async (facet) => {
          assert.deepEqual(facet, { field: "style", value: "Jazz-Funk" });
          return [
            catalog("Owned under a different name", 72, 51, "Fixture Artist", [
              "Jazz-Funk",
            ]),
            catalog("First Related Album", 73, 62, "New Artist", ["Jazz-Funk"]),
            catalog("First Related Album", 74, 62, "New Artist", ["Jazz-Funk"]),
            catalog("Another Album By First Artist", 75, 63, "New Artist", [
              "Jazz-Funk",
            ]),
            catalog("Different Artist Album", 76, 64, "Different Artist", [
              "Jazz-Funk",
            ]),
            catalog("Unrelated Album", 77, 65, "Unrelated Artist", ["Punk"]),
          ];
        },
        () => [],
      ),
    async (id) => {
      checked.push(id);
      return id === 73
        ? null
        : {
            copiesForSale: 55,
            lowestAskingPrice: { currency: "USD", value: 19.55 },
          };
    },
  );
  assert.deepEqual(checked, [73, 74, 76]);
  assert.deepEqual(
    result.picks.map(({ id }) => id),
    [74, 76],
  );
  assert.deepEqual(result.picks[0].reason, {
    kind: "collection",
    connection: { kind: "style", styles: ["Jazz-Funk"] },
    shelfTitle: "Original Album",
  });
});

test("Shop continues after the last checked album and returns no cursor when exhausted", async () => {
  const { signal } = new AbortController();
  const albums = Array.from({ length: 8 }, (_, index) =>
    play(`Candidate ${index}`, "08"),
  );
  const checked: number[] = [];
  function page(offset: number, limit?: number) {
    return shopRecommendations(
      [],
      albums,
      signal,
      { offset, limit },
      async (title) => {
        const id = Number(title.slice(-1)) + 100;
        return [pressing(title, id, id)];
      },
      async (id) => {
        checked.push(id);
        return {
          copiesForSale: 1,
          lowestAskingPrice: { value: 20, currency: "USD" },
        };
      },
    );
  }
  const first = await page(0);
  assert.deepEqual(
    first.picks.map(({ id }) => id),
    [100, 101, 102, 103, 104, 105],
  );
  assert.equal(first.nextOffset, 6);
  const second = await page(first.nextOffset!, 1);
  assert.deepEqual(
    second.picks.map(({ id }) => id),
    [106],
  );
  assert.equal(second.nextOffset, 7);
  const third = await page(second.nextOffset!);
  assert.deepEqual(
    third.picks.map(({ id }) => id),
    [107],
  );
  assert.equal(third.nextOffset, null);
  assert.deepEqual(checked, [100, 101, 102, 103, 104, 105, 106, 107]);
});
