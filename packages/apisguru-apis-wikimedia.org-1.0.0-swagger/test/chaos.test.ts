import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  TimeoutError,
  TokenSource,
  parseRetryAfter,
  type FetchLike,
  type JsonObject,
  type TokenResponse,
} from "../src/client";
import { createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

type Handler = (call: number, init: RequestInit | undefined) => Response | Promise<Response>;

interface StatefulServer {
  fetch: FetchLike;
  calls: Recorded[];
  count(): number;
}

/** Stateful mock HTTP server: every call is recorded and answered by `handler`. */
function stateful(handler: Handler): StatefulServer {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(calls.length, init);
  };
  return { fetch: fetchImpl, calls, count: () => calls.length };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty(status = 204): Response {
  return new Response(null, { status });
}

/** A transport that never answers until its AbortSignal fires. */
const hanging: FetchLike = (_input, init) =>
  new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (!signal) {
      return;
    }
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });

function first<T>(items: readonly T[]): T {
  const value = items[0];
  if (value === undefined) {
    throw new Error("expected at least one recorded call");
  }
  return value;
}

describe("parseRetryAfter", () => {
  test("parses delta-seconds into milliseconds", () => {
    expect(parseRetryAfter("3")).toBe(3000);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter("1.5")).toBe(1500);
  });

  test("parses HTTP-date values relative to the supplied clock", () => {
    const now = Date.UTC(2020, 0, 1, 0, 0, 0);
    const header = new Date(now + 5000).toUTCString();
    expect(parseRetryAfter(header, now)).toBe(5000);
    expect(parseRetryAfter(header, now + 4000)).toBe(1000);
    expect(parseRetryAfter(new Date(now - 5000).toUTCString(), now)).toBe(0);
  });

  test("returns null for missing or unparseable values", () => {
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("  ")).toBeNull();
    expect(parseRetryAfter("not-a-date")).toBeNull();
  });
});

describe("stateful retry behaviour", () => {
  test("429 honours Retry-After before succeeding", async () => {
    const server = stateful((call) => (call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTransformLanguagePairs()).resolves.toEqual({ ok: true });
    expect(server.count()).toBe(2);
  });

  test("429 surfaces ApiError with the parsed problem body once retries are exhausted", async () => {
    const server = stateful(() => json({ title: "rate limited" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.getFeedAvailability().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ title: "rate limited" });
    }
    expect(server.count()).toBe(3);
  });

  test("an oversized Retry-After is capped by maxRetryDelayMs", async () => {
    const server = stateful((call) => (call === 1 ? json({}, 429, { "Retry-After": "100" }) : json({ ok: true })));
    const client = new OrchidClient({ fetch: server.fetch, maxRetryDelayMs: 5, maxRetries: 1 });
    const started = performance.now();
    await expect(client.getFeedAvailability()).resolves.toEqual({ ok: true });
    expect(performance.now() - started).toBeLessThan(1000);
  });

  test("502 transient outage is retried then succeeds", async () => {
    const server = stateful((call) => (call === 1 ? json({ title: "bad gateway" }, 502) : json({ items: [] })));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUniqueDevices({ project: "en.wikipedia", accessSite: "all-sites", granularity: "daily", start: "20200101", end: "20200102" })).resolves.toEqual({ items: [] });
    expect(server.count()).toBe(2);
  });

  test("503 followed by 504 is retried through to success", async () => {
    const server = stateful((call) => {
      if (call === 1) return json({ title: "unavailable" }, 503);
      if (call === 2) return json({ title: "gateway timeout" }, 504);
      return json({ pages: [] });
    });
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getPageviewsTop({ project: "en.wikipedia", access: "all-access", year: "2020", month: "01", day: "01" })).resolves.toEqual({ pages: [] });
    expect(server.count()).toBe(3);
  });

  test("persistent 503 ends in ApiError after the retry budget", async () => {
    const server = stateful(() => json({ title: "down" }, 503));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPageviewsTopByCountry({ project: "en.wikipedia", access: "desktop", year: "2020", month: "02" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(server.count()).toBe(2);
  });

  test("504 alone is still retried", async () => {
    const server = stateful((call) => (call === 1 ? json({}, 504) : json({ pairs: [] })));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getTransformLanguagePairs()).resolves.toEqual({ pairs: [] });
    expect(server.count()).toBe(2);
  });

  test("a retried POST resends the identical form body", async () => {
    const server = stateful((call) => (call === 1 ? json({}, 503) : json({ contents: "<p>bonjour</p>" })));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await client.postTransformHtml({ fromLang: "en", toLang: "fr", html: "<p>hi</p>" });
    expect(server.count()).toBe(2);
    expect(server.calls[1]?.body).toBe(server.calls[0]?.body);
    expect(server.calls[1]?.body).toBe("html=%3Cp%3Ehi%3C%2Fp%3E");
  });
});

describe("payload edge cases", () => {
  test("an empty 204 response decodes to null", async () => {
    const server = stateful(() => empty(204));
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.getTransformLanguagePairs()).resolves.toBeNull();
  });

  test("an empty 200 body also decodes to null", async () => {
    const server = stateful(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.getFeedAvailability()).resolves.toBeNull();
  });

  test("malformed JSON on a 2xx response raises a descriptive ApiError", async () => {
    const server = stateful(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    const error = await client.getTransformLanguagePairs().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("a malformed error body is preserved verbatim on the ApiError", async () => {
    const server = stateful(() => new Response("<html>boom</html>", { status: 500 }));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 2 });
    const error = await client.getFeedAvailability().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom</html>");
    }
    expect(server.count()).toBe(1);
  });

  test("500 is not treated as a transient outage", async () => {
    const server = stateful(() => json({ title: "server error" }, 500));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getFeedAvailability()).rejects.toThrow("HTTP 500");
    expect(server.count()).toBe(1);
  });
});

describe("timeouts, aborts and transport failures", () => {
  test("an AbortController timeout surfaces as TimeoutError after retries", async () => {
    const client = new OrchidClient({ fetch: hanging, timeoutMs: 5, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.getFeedAvailability().catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timeoutMs).toBe(5);
    }
  });

  test("a timeout on the first attempt is retried and can succeed", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = (input, init) => {
      calls += 1;
      if (calls === 1) {
        return hanging(input, init);
      }
      return Promise.resolve(json({ recovered: true }));
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getFeedAvailability()).resolves.toEqual({ recovered: true });
  });

  test("network failures are retried before succeeding", async () => {
    const server = stateful((call) => {
      if (call === 1) throw new TypeError("network down");
      return json({ ok: true });
    });
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFeedAvailability()).resolves.toEqual({ ok: true });
    expect(server.count()).toBe(2);
  });

  test("exhausted network failures rethrow the transport error", async () => {
    const server = stateful(() => {
      throw new TypeError("network down");
    });
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getFeedAvailability()).rejects.toThrow("network down");
    expect(server.count()).toBe(2);
  });

  test("an already aborted caller signal prevents any request", async () => {
    const server = stateful(() => json({}));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.getFeedAvailability({ signal: controller.signal })).rejects.toThrow("Request aborted");
    expect(server.count()).toBe(0);
  });

  test("aborting during backoff stops the retry loop immediately", async () => {
    const server = stateful(() => json({}, 503));
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 5);
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 500, maxRetries: 3 });
    const started = performance.now();
    await expect(client.getFeedAvailability({ signal: controller.signal })).rejects.toThrow("Request aborted");
    expect(performance.now() - started).toBeLessThan(400);
    expect(server.count()).toBe(1);
  });
});

describe("OAuth refresh races", () => {
  test("concurrent getToken callers share a single refresh", async () => {
    let refreshes = 0;
    const source = new TokenSource({
      refresh: async () => {
        refreshes += 1;
        await Promise.resolve();
        return { token: "token-1", expiresInMs: 1000 };
      },
    });
    const results = await Promise.all([source.getToken(), source.getToken(), source.getToken()]);
    expect(results).toEqual(["token-1", "token-1", "token-1"]);
    expect(refreshes).toBe(1);
    expect(source.refreshCount).toBe(1);
  });

  test("refreshToken joins the in-flight refresh instead of stampeding", async () => {
    let refreshes = 0;
    const source = new TokenSource({
      refresh: async () => {
        refreshes += 1;
        const minted = `fresh-${refreshes}`;
        await Promise.resolve();
        await Promise.resolve();
        return { token: minted };
      },
    });
    const first = source.getToken();
    const second = source.refreshToken("stale-token");
    const [a, b] = await Promise.all([first, second]);
    expect(refreshes).toBe(1);
    expect(a).toBe("fresh-1");
    expect(b).toBe("fresh-1");
  });

  test("an expired token is refreshed again on the next call", async () => {
    let now = 1000;
    let minted = 0;
    const source = new TokenSource({
      clock: () => now,
      refresh: async () => {
        minted += 1;
        return { token: `t${minted}`, expiresInMs: 100 };
      },
    });
    expect(await source.getToken()).toBe("t1");
    now += 50;
    expect(await source.getToken()).toBe("t1");
    now += 100;
    expect(await source.getToken()).toBe("t2");
    expect(source.refreshCount).toBe(2);
  });

  test("a failed refresh clears the in-flight slot so the next call retries", async () => {
    let failing = true;
    const source = new TokenSource({
      refresh: async () => {
        if (failing) {
          throw new Error("token endpoint unavailable");
        }
        return { token: "recovered" };
      },
    });
    await expect(source.getToken()).rejects.toThrow("token endpoint unavailable");
    failing = false;
    expect(await source.getToken()).toBe("recovered");
  });

  test("an empty token from the refresh endpoint is rejected", async () => {
    const source = new TokenSource({ refresh: async () => ({ token: "" }) });
    await expect(source.getToken()).rejects.toThrow("OAuth refresh returned an empty token");
  });

  test("a 401 replays the request with the refreshed bearer token", async () => {
    const seen: string[] = [];
    const server = stateful((call, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      return call === 1 ? json({ title: "expired" }, 401) : json({ ok: true });
    });
    let minted = 0;
    const tokenSource = new TokenSource({
      refresh: async (): Promise<TokenResponse> => {
        minted += 1;
        return { token: `bearer-${minted}` };
      },
    });
    const client = new OrchidClient({ fetch: server.fetch, tokenSource });
    await expect(client.getFeedAvailability()).resolves.toEqual({ ok: true });
    expect(seen).toEqual(["Bearer bearer-1", "Bearer bearer-2"]);
    expect(server.count()).toBe(2);
  });

  test("concurrent 401s trigger exactly one shared refresh", async () => {
    let refreshes = 0;
    const server = stateful((_call, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer token-1" ? json({ title: "expired" }, 401) : json({ ok: true });
    });
    const tokenSource = new TokenSource({
      refresh: async () => {
        refreshes += 1;
        const minted = `token-${refreshes}`;
        if (refreshes > 1) {
          await Promise.resolve();
          await Promise.resolve();
        }
        return { token: minted };
      },
    });
    const client = new OrchidClient({ fetch: server.fetch, tokenSource });
    const results = await Promise.all([client.getFeedAvailability(), client.getFeedAvailability()]);
    expect(results).toEqual([{ ok: true }, { ok: true }]);
    expect(refreshes).toBe(2);
    expect(server.calls.filter((call) => call.headers.get("Authorization") === "Bearer token-2")).toHaveLength(2);
  });

  test("a 401 without a token source is not retried", async () => {
    const server = stateful(() => json({ title: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 3 });
    await expect(client.getFeedAvailability()).rejects.toThrow("HTTP 401");
    expect(server.count()).toBe(1);
  });

  test("a 401 is only replayed once even if the refreshed token is also rejected", async () => {
    const server = stateful(() => json({ title: "unauthorized" }, 401));
    let refreshes = 0;
    const tokenSource = new TokenSource({
      refresh: async () => {
        refreshes += 1;
        return { token: `token-${refreshes}` };
      },
    });
    const client = new OrchidClient({ fetch: server.fetch, tokenSource, maxRetries: 3 });
    await expect(client.getFeedAvailability()).rejects.toThrow("HTTP 401");
    expect(server.count()).toBe(2);
    expect(refreshes).toBe(2);
  });
});

describe("hostile input handling", () => {
  test("CRLF sequences in configured headers are rejected before sending", async () => {
    const server = stateful(() => json({}));
    const client = new OrchidClient({ fetch: server.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getFeedAvailability()).rejects.toThrow("Invalid CRLF sequence");
    expect(server.count()).toBe(0);
  });

  test("CRLF sequences in the user agent are rejected", async () => {
    const server = stateful(() => json({}));
    const client = new OrchidClient({ fetch: server.fetch, userAgent: "agent\nsecond-line" });
    await expect(client.getFeedAvailability()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("path traversal inside a path parameter stays encoded and same-origin", async () => {
    const server = stateful(() => json({ ok: true }));
    const client = new OrchidClient({ fetch: server.fetch });
    await client.getMathFormula({ hash: "../../etc/passwd" });
    const url = new URL(first(server.calls).url);
    expect(url.origin).toBe("https://wikimedia.org");
    expect(url.pathname).toBe("/api/rest_v1/media/math/formula/..%2F..%2Fetc%2Fpasswd");
  });

  test("a __proto__ payload does not pollute Object.prototype", async () => {
    const server = stateful(() => new Response('{"__proto__":{"polluted":true},"items":[]}', { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch });
    const result = (await client.getFeedAvailability()) as JsonObject;
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    expect(Object.keys(result)).toEqual(["__proto__", "items"]);
  });

  test("empty query values are dropped while falsy numbers are kept", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/feed/availability", { a: "", b: null, c: undefined, d: 0, e: false });
    expect(url.searchParams.has("a")).toBe(false);
    expect(url.searchParams.has("b")).toBe(false);
    expect(url.searchParams.has("c")).toBe(false);
    expect(url.searchParams.get("d")).toBe("0");
    expect(url.searchParams.get("e")).toBe("false");
  });
});

describe("MCP chaos handling", () => {
  test("an empty 204 body becomes the JSON literal null in tool output", async () => {
    const server = stateful(() => empty(204));
    const tools = createMcpTools(new OrchidClient({ fetch: server.fetch }));
    const tool = tools.find((entry) => entry.name === "get_transform_language_pairs");
    if (!tool) {
      throw new Error("get_transform_language_pairs tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("a persistent 503 is reported as a tool error with the status prefix", async () => {
    const server = stateful(() => json({ title: "down" }, 503));
    const tools = createMcpTools(new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 }));
    const tool = tools.find((entry) => entry.name === "get_feed_availability");
    if (!tool) {
      throw new Error("get_feed_availability tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("a transient 429 is retried transparently inside the tool handler", async () => {
    const server = stateful((call) => (call === 1 ? json({}, 429, { "Retry-After": "0" }) : json({ items: [{ devices: 3 }] })));
    const tools = createMcpTools(new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 }));
    const tool = tools.find((entry) => entry.name === "get_unique_devices");
    if (!tool) {
      throw new Error("get_unique_devices tool missing");
    }
    const result = await tool.handler({ project: "en.wikipedia", accessSite: "all-sites", granularity: "daily", start: "20200101", end: "20200102" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"items\":[{\"devices\":3}]}");
    expect(server.count()).toBe(2);
  });
});
