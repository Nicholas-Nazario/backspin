import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { POST as saveListener } from "../app/api/listening/account/route";
import { POST as buildPicks } from "../app/api/listening/recent/route";
import { database } from "../lib/db";
import { resetScheduler } from "../lib/discogs";
import {
  guestListeningCookie,
  readListeningSource,
} from "../lib/listening-source";
import { publicCollectionCookie, seal } from "../lib/session";

test("guests can select public listening history before choosing a collection", async (t) => {
  const env = {
    APP_URL: "http://localhost:3011",
    DATABASE_PATH: ":memory:",
    DISCOGS_CONSUMER_KEY: "fixture-key",
    DISCOGS_CONSUMER_SECRET: "fixture-secret",
    SESSION_KEY: "17".repeat(32),
  };
  const previous = { ...process.env };
  Object.assign(process.env, env);
  t.after(() => {
    database().close();
    resetScheduler();
    for (const name of Object.keys(env)) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    }
  });

  const upstream = t.mock.method(
    globalThis,
    "fetch",
    async (input: string | URL, init?: RequestInit) => {
      const url = new URL(input);
      if (url.hostname === "api.listenbrainz.org") {
        if (url.pathname === "/1/user/missing/listens")
          return new Response(null, { status: 404 });
        assert.equal(url.pathname, "/1/user/fixture-listener/listens");
        if (url.searchParams.get("count") === "1")
          return Response.json({ payload: { listens: [] } });
        return Response.json({
          payload: {
            listens: [
              {
                listened_at: Math.floor(Date.now() / 1000),
                track_metadata: {
                  release_name: "Fixture Album",
                  artist_name: "Fixture Artist",
                  track_name: "Fixture Track",
                },
              },
            ],
          },
        });
      }
      assert.equal(url.hostname, "api.discogs.com");
      assert.match(url.pathname, /^\/users\/fixture-collection\/collection\//);
      assert.equal(
        new Headers(init?.headers).get("authorization"),
        "Discogs key=fixture-key, secret=fixture-secret",
      );
      return Response.json({
        pagination: { pages: 1 },
        releases: [
          {
            id: 30,
            instance_id: 31,
            basic_information: {
              id: 30,
              title: "Fixture Album",
              year: 2020,
              artists: [{ name: "Fixture Artist" }],
              styles: ["Ambient"],
              genres: ["Electronic"],
            },
          },
        ],
      });
    },
  );

  function request(path: string, cookie = "", form?: Record<string, string>) {
    return new NextRequest(env.APP_URL + path, {
      method: "POST",
      headers: { origin: env.APP_URL, cookie },
      body: form && new URLSearchParams(form),
    });
  }

  const saved = await saveListener(
    request("/api/listening/account", "", { username: " fixture-listener " }),
  );
  assert.equal(saved.status, 303);
  assert.match(saved.headers.get("location")!, /listening=connected$/);
  const cookie = saved.cookies.get(guestListeningCookie)!;
  assert.equal(cookie.httpOnly, true);
  assert.equal(
    readListeningSource(undefined, cookie.value),
    "fixture-listener",
  );
  assert.equal(readListeningSource(533, cookie.value), undefined);
  const listener = `${guestListeningCookie}=${cookie.value}`;

  const missing = await saveListener(
    request("/api/listening/account", listener, { username: "missing" }),
  );
  assert.match(missing.headers.get("location")!, /listening=missing$/);
  assert.equal(missing.cookies.has(guestListeningCookie), false);

  const picksPath =
    "/api/listening/recent?username=other-collection&catalogOnline=0";
  assert.equal((await buildPicks(request(picksPath, listener))).status, 401);
  const collection = `${publicCollectionCookie}=${seal({
    purpose: "public-collection",
    username: "fixture-collection",
    expires: Date.now() + 60_000,
  })}`;
  assert.equal((await buildPicks(request(picksPath, collection))).status, 403);
  const result = await buildPicks(
    request(picksPath, `${collection}; ${listener}`),
  );
  assert.equal(result.status, 200);
  assert.equal(
    (await result.json()).onShelf[0]?.entry.basic_information.title,
    "Fixture Album",
  );
  assert.equal(upstream.mock.callCount(), 4);
  assert.deepEqual(
    database().prepare("SELECT * FROM listening_accounts").all(),
    [],
  );

  const disconnected = await saveListener(
    request("/api/listening/account", listener, { action: "disconnect" }),
  );
  assert.match(
    disconnected.headers.get("location")!,
    /listening=disconnected$/,
  );
  assert.equal(disconnected.cookies.get(guestListeningCookie)?.maxAge, 0);
});
