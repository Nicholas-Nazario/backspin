import assert from "node:assert/strict";
import test from "node:test";
import { openDatabase } from "../lib/db";
import {
  listeningUsername,
  setListeningUsername,
} from "../lib/listening-account";
import { recentListens, ListeningError } from "../lib/listenbrainz";

test("listening connections can change independently for each Discogs account", () => {
  const db = openDatabase(":memory:");
  try {
    setListeningUsername(db, 1, "first");
    setListeningUsername(db, 2, "second");
    setListeningUsername(db, 1, "updated");
    assert.equal(listeningUsername(db, 1), "updated");
    setListeningUsername(db, 1, null);
    assert.equal(listeningUsername(db, 1), undefined);
    assert.equal(listeningUsername(db, 2), "second");
  } finally {
    db.close();
  }
});

test("bounded newest-first listens preserve repeat plays and prefer exact release artwork", async () => {
  const now = Math.floor(Date.now() / 1000),
    id = "f34c7652-04a6-40fd-8c37-e7c3c3486660";
  const row = (time: number) => ({
    listened_at: time,
    track_metadata: {
      release_name: "Fixture",
      artist_name: "Fixture artist",
      track_name: "Tune",
      additional_info: { release_mbid: id },
    },
  });
  const rows = [
    ...Array.from({ length: 49 }, (_, i) => row(now - i)),
    row(now - 48),
  ];
  let calls = 0;
  const result = await recentListens(
    "Fixture Listener",
    new AbortController().signal,
    async (url) => {
      const target = new URL(String(url));
      assert.equal(target.hostname, "api.listenbrainz.org");
      if (calls++)
        assert.equal(target.searchParams.get("max_ts"), String(now - 48));
      return Response.json({
        payload: {
          listens: calls === 1 ? rows : [row(now - 49), row(now - 40 * 86400)],
        },
      });
    },
  );
  assert.equal(result.plays.length, 50);
  assert.equal(calls, 2);
  assert.equal(result.newestListen, new Date(now * 1000).toISOString());
  assert.equal(
    result.plays[0].artworkUrl,
    "https://coverartarchive.org/release/" + id + "/front-250",
  );
});

test("empty, unknown and throttled histories remain distinct", async () => {
  const signal = new AbortController().signal;
  assert.deepEqual(
    await recentListens("fixture", signal, async () =>
      Response.json({ payload: { listens: [] } }),
    ),
    { plays: [], newestListen: null },
  );
  for (const status of [404, 429, 503]) {
    await assert.rejects(
      recentListens(
        "fixture",
        signal,
        async () =>
          new Response(null, { status, headers: { "retry-after": "30" } }),
      ),
      (e) =>
        e instanceof ListeningError &&
        e.status === (status === 503 ? 502 : status),
    );
  }
});
