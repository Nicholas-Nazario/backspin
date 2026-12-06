import assert from "node:assert/strict";
import test from "node:test";
import { UpstreamError } from "../lib/discogs";
import { listeningRecommendations } from "../lib/listening-recommendations";

const entries = [
  {
    id: 1,
    instance_id: 1,
    basic_information: {
      title: "Owned",
      artists: [{ name: "Artist" }],
      styles: ["Ambient"],
    },
  },
];
const plays = Array.from({ length: 8 }, (_, index) => ({
  albumId: `album${index}`,
  album: `Album ${index}`,
  artists: ["Another Artist"],
  playedAt: "2026-11-22T16:00:00Z",
}));
const token = { key: "fixture", secret: "fixture" };

test("one server result ranks all distinct eligible recent releases", async () => {
  const searched: string[] = [];
  const results = await listeningRecommendations(
    entries,
    [...plays, plays[0]],
    { masters: {} },
    token,
    new AbortController().signal,
    async (title) => {
      searched.push(title);
      return title === "Album 7"
        ? { genres: [], styles: ["Ambient"], year: null }
        : null;
    },
  );
  assert.deepEqual(
    searched,
    plays.map(({ album }) => album),
  );
  assert.equal(results.recommended[0].matches[0].play.album, "Album 7");
  assert.equal(results.warning, undefined);
});

for (const status of [401, 429]) {
  test(`Discogs ${status} stops live requests and preserves later snapshot matches`, async () => {
    const checked: string[] = [];
    const online: string[] = [];
    const results = await listeningRecommendations(
      entries,
      plays,
      { masters: {} },
      token,
      new AbortController().signal,
      async (title, _artists, _token, _signal, _fetcher, options) => {
        checked.push(title);
        if (options?.fetchCatalogOnline !== false) {
          online.push(title);
          if (title === "Album 1") throw new UpstreamError(status);
        }
        return ["Album 0", "Album 7"].includes(title)
          ? { genres: [], styles: ["Ambient"], year: null }
          : null;
      },
      { fetchCatalogOnline: true },
    );
    assert.deepEqual(
      checked,
      plays.map(({ album }) => album),
    );
    assert.deepEqual(online, ["Album 0", "Album 1"]);
    assert.match(
      results.warning ?? "",
      status === 429
        ? /limited catalog requests/
        : /couldn’t finish the catalog search/,
    );
    assert.deepEqual(
      results.recommended[0].matches.map(({ play }) => play.album),
      ["Album 0", "Album 7"],
    );
  });
}
