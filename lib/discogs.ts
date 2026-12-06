import { apiFetch } from "./api-debug";
import { setTimeout as delay } from "node:timers/promises";
import OAuth from "oauth-1.0a";
import { createHmac } from "node:crypto";
export type Token = { key: string; secret: string };
export class UpstreamError extends Error {
  constructor(
    public status: number,
    public retryAfter = 60,
  ) {
    super("Discogs request failed");
  }
}
let tail: Promise<unknown> = Promise.resolve();
let nextRequest = 0;
export function resetScheduler() {
  nextRequest = 0;
}
export async function request(
  path: string,
  token?: Token,
  method = "GET",
  extra: Record<string, string> = {},
  fetcher: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<Response> {
  const work = async () => {
    const wait = nextRequest - Date.now();
    signal?.throwIfAborted();
    if (wait > 0) await delay(wait, undefined, { signal });
    const key = process.env.DISCOGS_CONSUMER_KEY,
      secret = process.env.DISCOGS_CONSUMER_SECRET;
    if (!key || !secret)
      throw new Error("Discogs application is not configured");
    const url = new URL("https://api.discogs.com" + path);
    // oauth-1.0a decodes percent escapes but treats a raw plus as a literal plus.
    const query = url.search.replaceAll("+", "%20");
    const requestUrl = url.origin + url.pathname + query;
    // Discogs accepts application credentials for public reads. OAuth
    // signatures are used for account requests and the token handshake.
    let auth = { Authorization: `Discogs key=${key}, secret=${secret}` };
    if (token || method !== "GET") {
      const oauth = new OAuth({
        consumer: { key, secret },
        signature_method: "HMAC-SHA1",
        hash_function: (base, key) =>
          createHmac("sha1", key).update(base).digest("base64"),
      });
      const signed = oauth.authorize(
        { url: requestUrl, method, data: extra },
        token,
      );
      auth = oauth.toHeader({ ...signed, ...extra });
    }
    const timeout = AbortSignal.timeout(20000);
    const response = await apiFetch(
      requestUrl,
      {
        method,
        headers: {
          ...auth,
          "User-Agent": process.env.DISCOGS_USER_AGENT || "MysteryDJ/0.1",
          Accept: "application/vnd.discogs.v2.discogs+json",
        },
        cache: "no-store",
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      },
      fetcher,
    );
    const limit = Number(response.headers.get("x-discogs-ratelimit")) || 60;
    nextRequest = Date.now() + Math.max(1100, Math.ceil(60000 / limit));
    const retryHeader = response.headers.get("retry-after");
    const retry = retryHeader
      ? /^\d+$/.test(retryHeader)
        ? Number(retryHeader)
        : Math.ceil((Date.parse(retryHeader) - Date.now()) / 1000)
      : 60;
    if (
      response.status === 429 ||
      response.headers.get("x-discogs-ratelimit-remaining") === "0"
    )
      nextRequest = Date.now() + Math.max(1, Math.min(retry || 60, 300)) * 1000;
    if (!response.ok)
      throw new UpstreamError(response.status, Math.max(1, retry || 60));
    return response;
  };
  const result = tail.then(work);
  tail = result.catch(() => {});
  return result;
}
export async function oauthToken(
  path: string,
  token?: Token,
  extra: Record<string, string> = {},
) {
  const response = await request(path, token, "POST", extra);
  const params = new URLSearchParams(await response.text());
  const key = params.get("oauth_token"),
    secret = params.get("oauth_token_secret");
  if (!key || !secret) throw new Error("Invalid OAuth response");
  return { key, secret };
}
