import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "../app/api/auth/public-collection/route";
import { resetScheduler } from "../lib/discogs";
import { publicCollectionCookie, readCollectionAccess } from "../lib/session";

test("public collection entry verifies access without a user token", async (t) => {
  const env = {
    APP_URL: "http://localhost:3011",
    DISCOGS_CONSUMER_KEY: "fixture-key",
    DISCOGS_CONSUMER_SECRET: "fixture-secret",
    SESSION_KEY: "12".repeat(32),
  };
  const previous = { ...process.env };
  Object.assign(process.env, env);
  t.after(() => {
    for (const name of Object.keys(env)) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    }
    resetScheduler();
  });

  const upstream = t.mock.method(
    globalThis,
    "fetch",
    async (url: string, init: RequestInit) => {
      assert.match(
        url,
        /^https:\/\/api\.discogs\.com\/users\/(private|public)\/collection\/folders\/0\/releases\?/,
      );
      assert.equal(
        new Headers(init.headers).get("authorization") ?? "",
        "Discogs key=fixture-key, secret=fixture-secret",
      );
      return url.includes("/private/")
        ? new Response(null, { status: 403 })
        : Response.json({ pagination: { pages: 1 }, releases: [] });
    },
  );
  function submit(username: string, cookie?: string) {
    return POST(
      new NextRequest(env.APP_URL + "/api/auth/public-collection", {
        method: "POST",
        headers: {
          origin: env.APP_URL,
          ...(cookie ? { cookie: `${publicCollectionCookie}=${cookie}` } : {}),
        },
        body: new URLSearchParams({ username }),
      }),
    );
  }

  const invalid = await submit("../private");
  assert.match(
    invalid.headers.get("location") ?? "",
    /publicCollection=invalid/,
  );
  assert.equal(upstream.mock.callCount(), 0);

  const denied = await submit("private");
  assert.match(
    denied.headers.get("location") ?? "",
    /publicCollection=missing/,
  );
  assert.equal(denied.cookies.has(publicCollectionCookie), false);

  resetScheduler();
  const allowed = await submit(" public ");
  assert.equal(allowed.status, 303);
  const cookie = allowed.cookies.get(publicCollectionCookie);
  assert.equal(cookie?.httpOnly, true);
  const access = readCollectionAccess(undefined, cookie?.value);
  assert.equal(access?.username, "public");
  assert.equal(access?.token, undefined);
  assert.equal(access?.userId, undefined);

  const invalidSwitch = await submit("../private", cookie?.value);
  assert.equal(
    invalidSwitch.headers.get("location"),
    env.APP_URL + "/settings?publicCollection=invalid",
  );
  assert.equal(invalidSwitch.cookies.has(publicCollectionCookie), false);
});
