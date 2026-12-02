import assert from "node:assert/strict";
import test from "node:test";
import { apiFetch } from "../lib/api-debug";

test("API tracing requires development, loopback, and explicit opt-in", async (t) => {
  const env = { ...process.env };
  t.after(() => {
    process.env = env;
  });
  const logs = t.mock.method(console, "info", () => {});
  const original = Response.json({ ok: true });
  const clone = t.mock.method(original, "clone");
  const fetcher = async () => original;

  const configs = [
    {
      NODE_ENV: "production",
      APP_URL: "http://127.0.0.1:3011",
      NEXT_PUBLIC_LOCAL_API_DEBUG: "1",
    },
    {
      NODE_ENV: "development",
      APP_URL: "https://example.org",
      NEXT_PUBLIC_LOCAL_API_DEBUG: "1",
    },
    {
      NODE_ENV: "development",
      APP_URL: "http://localhost:3000",
      NEXT_PUBLIC_LOCAL_API_DEBUG: "0",
    },
  ];
  for (const config of configs) {
    Object.assign(process.env, config);
    assert.equal(
      await apiFetch("https://api.spotify.com/v1/me", {}, fetcher),
      original,
    );
  }
  assert.equal(logs.mock.callCount(), 0);
  assert.equal(clone.mock.callCount(), 0);
});

test("local API traces omit credentials and preserve the caller's response", async (t) => {
  const env = { ...process.env };
  t.after(() => {
    process.env = env;
  });
  Object.assign(process.env, {
    NODE_ENV: "development",
    APP_URL: "http://127.0.0.1:3011",
    NEXT_PUBLIC_LOCAL_API_DEBUG: "1",
  });
  const logs = t.mock.method(console, "info", () => {});
  const payload = {
    items: [{ name: "Example album", refresh_token: "private-field" }],
    next: "https://api.spotify.com/v1/me?access_token=private-next",
  };
  const response = await apiFetch(
    "https://api.spotify.com/v1/me?api_key=private-query",
    { headers: { Authorization: "Bearer private-header" } },
    async () =>
      Response.json(payload, { headers: { "Set-Cookie": "private-cookie" } }),
  );
  assert.deepEqual(await response.json(), payload);
  const [label, trace] = logs.mock.calls[0].arguments;
  assert.equal(label, "api.debug");
  assert.match(trace, /Example album/);
  assert.doesNotMatch(trace, /private-/);

  await apiFetch(
    "https://accounts.spotify.com/api/token?code=private-code",
    { method: "POST", body: new URLSearchParams({ state: "private-state" }) },
    async () => Response.json({ message: "private-body" }),
  );
  const authTrace = logs.mock.calls[1].arguments[1];
  assert.doesNotMatch(authTrace, /private-|\?code/);
});
