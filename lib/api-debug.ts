const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

function enabled() {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.NEXT_PUBLIC_LOCAL_API_DEBUG !== "1"
  )
    return false;

  try {
    const origin =
      typeof window === "undefined"
        ? process.env.APP_URL
        : window.location.origin;
    return !!origin && loopbackHosts.has(new URL(origin).hostname);
  } catch {
    return false;
  }
}

function sensitive(name: string) {
  const key = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  return (
    /token|secret|password|authorization|cookie|signature|credential|apikey|session|verifier|^oauth/.test(
      key,
    ) ||
    [
      "code",
      "state",
      "clientid",
      "consumerkey",
      "oauthcallback",
      "nonce",
    ].includes(key)
  );
}

function cleanUrl(value: string) {
  const url = new URL(value, "http://localhost");
  url.username = "";
  url.password = "";
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (sensitive(key)) url.searchParams.set(key, "[redacted]");
  }
  return value.startsWith("/") ? url.pathname + url.search : url.href;
}

function cleanJson(value: unknown, name = ""): unknown {
  if (sensitive(name)) return "[redacted]";
  if (Array.isArray(value)) return value.map((item) => cleanJson(item));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, cleanJson(item, key)]),
    );
  }
  if (typeof value === "string" && /^(https?:\/\/|\/[^/])/.test(value)) {
    return cleanUrl(value);
  }
  return value;
}

function cleanHeaders(headers?: HeadersInit) {
  return Object.fromEntries(
    Array.from(new Headers(headers), ([key, value]) => [
      key,
      sensitive(key) ||
      ["location", "referer", "link", "www-authenticate"].includes(key)
        ? "[redacted]"
        : value,
    ]),
  );
}

function cleanBody(body: string, type: string) {
  if (!body) return null;
  if (/\bjson\b/i.test(type)) return cleanJson(JSON.parse(body));
  if (type.includes("application/x-www-form-urlencoded")) {
    return Array.from(new URLSearchParams(body), ([key, value]) => [
      key,
      cleanJson(value, key),
    ]);
  }
  return "[non-structured body omitted]";
}

function requestBody(init: RequestInit) {
  if (init.body instanceof URLSearchParams) {
    return cleanBody(init.body.toString(), "application/x-www-form-urlencoded");
  }
  if (typeof init.body === "string") {
    return cleanBody(
      init.body,
      new Headers(init.headers).get("content-type") ?? "",
    );
  }
  return init.body ? "[unsupported request body]" : null;
}

/** Trace application API calls without consuming the caller's response stream. */
export async function apiFetch(
  url: string,
  init: RequestInit = {},
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  if (!enabled()) return fetcher(url, init);
  const started = performance.now();
  const path = new URL(url, "http://localhost").pathname;
  // OAuth endpoints can return credentials even when a provider omits the content type.
  const auth =
    /\/(oauth|api\/auth)(\/|$)|\/api\/token$|\/api\/spotify\/(connect|callback|disconnect)$/.test(
      path,
    );
  const request = {
    method: init.method ?? "GET",
    url: auth ? cleanUrl(url).split("?")[0] : cleanUrl(url),
    headers: cleanHeaders(init.headers),
    body: "[redacted]" as unknown,
  };
  if (!auth) {
    try {
      request.body = requestBody(init);
    } catch {
      request.body = "[unreadable request body]";
    }
  }

  let response: Response;
  try {
    response = await fetcher(url, init);
  } catch (error) {
    console.info(
      "api.debug",
      JSON.stringify({
        request,
        durationMs: Math.round(performance.now() - started),
        error: error instanceof Error ? error.name : "FetchError",
      }),
    );
    throw error;
  }

  const durationMs = Math.round(performance.now() - started);
  let body: unknown = "[redacted]";
  if (!auth) {
    try {
      body = cleanBody(
        await response.clone().text(),
        response.headers.get("content-type") ?? "",
      );
    } catch {
      body = "[unreadable response body]";
    }
  }
  console.info(
    "api.debug",
    JSON.stringify({
      request,
      durationMs,
      response: {
        status: response.status,
        headers: cleanHeaders(response.headers),
        body,
      },
    }),
  );
  return response;
}
