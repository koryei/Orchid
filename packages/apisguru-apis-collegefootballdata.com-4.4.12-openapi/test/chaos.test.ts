import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, TimeoutError, type FetchLike } from "../src/client";
import {
  MockHttp,
  OAuthMock,
  delay,
  empty,
  hangingFetch,
  json,
  requireBearer,
  textResponse,
  truncated,
} from "./helpers";

const fast = { baseDelayMs: 1, maxDelayMs: 50 } as const;

describe("chaos: rate limits and transient outages", () => {
  test("429 with Retry-After seconds backs off and then succeeds", async () => {
    const http = new MockHttp().enqueue(
      () => json({ message: "slow down" }, 429, { "Retry-After": "0" }),
      () => json([{ id: 1 }])
    );
    const client = new OrchidClient({ fetch: http.fetch, ...fast, maxRetries: 2 });
    await expect(client.getPlayTypes()).resolves.toEqual([{ id: 1 }]);
    expect(http.count).toBe(2);
  });

  test("429 with an HTTP-date Retry-After is parsed and honoured", async () => {
    const at = new Date(Date.now() + 20).toUTCString();
    const http = new MockHttp().enqueue(
      () => json({ message: "slow down" }, 429, { "Retry-After": at }),
      () => json([{ id: 2 }])
    );
    const client = new OrchidClient({ fetch: http.fetch, ...fast, maxRetries: 2 });
    await expect(client.getPlayTypes()).resolves.toEqual([{ id: 2 }]);
    expect(http.count).toBe(2);
  });

  test("429 with a garbage Retry-After falls back to exponential backoff", async () => {
    const http = new MockHttp().enqueue(
      () => json({ message: "slow down" }, 429, { "Retry-After": "later" }),
      () => json([])
    );
    const client = new OrchidClient({ fetch: http.fetch, ...fast, maxRetries: 1 });
    await expect(client.getPlayTypes()).resolves.toEqual([]);
    expect(http.count).toBe(2);
  });

  test("429 delay is capped by maxDelayMs", async () => {
    const http = new MockHttp().enqueue(
      () => json({ message: "slow down" }, 429, { "Retry-After": "600" }),
      () => json([])
    );
    const client = new OrchidClient({ fetch: http.fetch, baseDelayMs: 1, maxDelayMs: 5, maxRetries: 1 });
    const started = Date.now();
    await expect(client.getPlayTypes()).resolves.toEqual([]);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(http.count).toBe(2);
  });

  test("exhausted 429 retries surface ApiError with the parsed body", async () => {
    const http = new MockHttp().always(() => json({ message: "too many" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch: http.fetch, ...fast, maxRetries: 2 });
    const error = await client.getPlayTypes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "too many" });
    }
    expect(http.count).toBe(3);
  });

  test("502 transient gateway failure is retried once and then succeeds", async () => {
    const http = new MockHttp().enqueue(
      () => json({ message: "bad gateway" }, 502),
      () => json([{ id: 3 }])
    );
    const client = new OrchidClient({ fetch: http.fetch, ...fast, maxRetries: 1 });
    await expect(client.getConferences()).resolves.toEqual([{ id: 3 }]);
    expect(http.count).toBe(2);
  });

  test("503 service unavailable is retried up to maxRetries", async () => {
    const http = new MockHttp().always(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch: http.fetch, ...fast, maxRetries: 3 });
    await expect(client.getVenues()).rejects.toThrow("HTTP 503");
    expect(http.count).toBe(4);
  });

  test("504 gateway timeout is retried and then succeeds", async () => {
    const http = new MockHttp().enqueue(
      () => json({ message: "timeout" }, 504),
      () => json({ team1: "A", team2: "B" })
    );
    const client = new OrchidClient({ fetch: http.fetch, ...fast, maxRetries: 1 });
    await expect(client.getTeamMatchup({ team1: "A", team2: "B" })).resolves.toEqual({ team1: "A", team2: "B" });
    expect(http.count).toBe(2);
  });

  test("500 internal error is not retried", async () => {
    const http = new MockHttp().always(() => json({ message: "boom" }, 500));
    const client = new OrchidClient({ fetch: http.fetch, ...fast, maxRetries: 3 });
    await expect(client.getPlayTypes()).rejects.toThrow("HTTP 500");
    expect(http.count).toBe(1);
  });

  test("404 is surfaced immediately with its body", async () => {
    const http = new MockHttp().always(() => json({ message: "missing" }, 404));
    const client = new OrchidClient({ fetch: http.fetch, ...fast, maxRetries: 3 });
    const error = await client.getGames({ year: 2023 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "missing" });
    }
    expect(http.count).toBe(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a stalled socket aborts after timeoutMs and raises TimeoutError", async () => {
    const client = new OrchidClient({ fetch: hangingFetch, timeoutMs: 10, maxRetries: 0 });
    const error = await client.getPlayTypes().catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timeoutMs).toBe(10);
      expect(error.status).toBe(408);
    }
  });

  test("a timeout on the first attempt is retried and then recovers", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      calls += 1;
      if (calls === 1) {
        return await new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        });
      }
      return json([{ id: 7 }]);
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 10, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getPlayTypes()).resolves.toEqual([{ id: 7 }]);
    expect(calls).toBe(2);
  });

  test("caller AbortSignal cancels an in-flight request", async () => {
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: hangingFetch, timeoutMs: 5_000, maxRetries: 0 });
    const pending = client.getTalent({}, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });

  test("an already-aborted signal rejects without dispatching", async () => {
    const http = new MockHttp();
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: http.fetch, maxRetries: 0 });
    await expect(client.getTalent({}, { signal: controller.signal })).rejects.toThrow("aborted before dispatch");
    expect(http.count).toBe(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response raises ApiError with the raw text", async () => {
    const http = new MockHttp().always(() => textResponse("{not-json", 200));
    const client = new OrchidClient({ fetch: http.fetch, maxRetries: 0 });
    const error = await client.getNFLPositions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("malformed JSON on an error response is kept as text", async () => {
    const http = new MockHttp().always(() => textResponse("<html>oops</html>", 500));
    const client = new OrchidClient({ fetch: http.fetch, maxRetries: 0 });
    const error = await client.getPlayTypes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>oops</html>");
    }
  });

  test("an empty 204 response resolves to undefined", async () => {
    const http = new MockHttp().always(() => empty(204));
    const client = new OrchidClient({ fetch: http.fetch, maxRetries: 0 });
    await expect(client.getPlayTypes()).resolves.toBeUndefined();
    expect(http.count).toBe(1);
  });

  test("an empty 200 body resolves to undefined", async () => {
    const http = new MockHttp().always(() => textResponse("", 200));
    const client = new OrchidClient({ fetch: http.fetch, maxRetries: 0 });
    await expect(client.getConferences()).resolves.toBeUndefined();
  });

  test("a truncated stream body is retried and then rejects", async () => {
    const http = new MockHttp().always(() => truncated());
    const client = new OrchidClient({ fetch: http.fetch, ...fast, maxRetries: 1 });
    await expect(client.getGames({ year: 2023 })).rejects.toThrow("truncated chunk");
    expect(http.count).toBe(2);
  });
});

describe("chaos: network failures", () => {
  test("a network error is retried and then succeeds", async () => {
    const http = new MockHttp().enqueue(
      () => {
        throw new Error("ECONNRESET");
      },
      () => json([{ id: 9 }])
    );
    const client = new OrchidClient({ fetch: http.fetch, ...fast, maxRetries: 1 });
    await expect(client.getPlayTypes()).resolves.toEqual([{ id: 9 }]);
    expect(http.count).toBe(2);
  });

  test("a persistent network error is rethrown after retries", async () => {
    const http = new MockHttp().always(() => {
      throw new Error("ENOTFOUND");
    });
    const client = new OrchidClient({ fetch: http.fetch, ...fast, maxRetries: 2 });
    await expect(client.getPlayTypes()).rejects.toThrow("ENOTFOUND");
    expect(http.count).toBe(3);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("20 concurrent 401s trigger exactly one single-flight refresh", async () => {
    const oauth = new OAuthMock();
    const http = new MockHttp().always(requireBearer(oauth, "default", [{ id: 1 }]));
    const client = new OrchidClient({ fetch: http.fetch, tokens: oauth, ...fast });
    const results = await Promise.all(Array.from({ length: 20 }, () => client.getPlayTypes()));
    expect(results).toHaveLength(20);
    expect(oauth.totalRefreshes()).toBe(1);
    expect(oauth.issued).toHaveLength(1);
    expect(new Set(results.map((r) => JSON.stringify(r))).size).toBe(1);
  });

  test("refresh is isolated per token scope", async () => {
    const oauth = new OAuthMock();
    const http = new MockHttp().always((request) => {
      const scope = request.url.searchParams.get("scope") ?? "default";
      return requireBearer(oauth, scope, [{ scope }])(request, 1);
    });
    const a = new OrchidClient({ fetch: http.fetch, tokens: oauth, tokenScope: "a", ...fast });
    const b = new OrchidClient({ fetch: http.fetch, tokens: oauth, tokenScope: "b", ...fast });
    const [ra, rb] = await Promise.all([
      a.call<unknown[]>("GET", "/play/types", { scope: "a" }),
      b.call<unknown[]>("GET", "/play/types", { scope: "b" }),
    ]);
    expect(ra).toEqual([{ scope: "a" }]);
    expect(rb).toEqual([{ scope: "b" }]);
    expect(oauth.refreshCounts.get("a")).toBe(1);
    expect(oauth.refreshCounts.get("b")).toBe(1);
  });

  test("a rejected refresh surfaces the error and is not cached", async () => {
    const oauth = new OAuthMock();
    oauth.failNextRefresh = true;
    const http = new MockHttp().always(() => json({ error: "invalid_token" }, 401));
    const client = new OrchidClient({ fetch: http.fetch, tokens: oauth, ...fast });
    await expect(client.getPlayTypes()).rejects.toThrow("refresh rejected");
    const error = await client.getPlayTypes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(oauth.totalRefreshes()).toBe(2);
    expect(oauth.issued).toHaveLength(1);
  });

  test("a 401 after refresh is surfaced as ApiError", async () => {
    const oauth = new OAuthMock();
    const http = new MockHttp().always(() => json({ error: "invalid_token" }, 401));
    const client = new OrchidClient({ fetch: http.fetch, tokens: oauth, ...fast });
    const error = await client.getPlayTypes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(http.count).toBe(2);
    expect(oauth.totalRefreshes()).toBe(1);
  });

  test("a stale token is replaced exactly once and reused afterwards", async () => {
    const oauth = new OAuthMock();
    const http = new MockHttp().always(requireBearer(oauth, "default", [{ ok: true }]));
    const client = new OrchidClient({ fetch: http.fetch, tokens: oauth, ...fast });
    await client.getPlayTypes();
    oauth.revoke();
    await client.getPlayTypes();
    await client.getPlayTypes();
    expect(oauth.totalRefreshes()).toBe(2);
    expect(oauth.issued).toHaveLength(2);
  });

  test("explicit refreshToken shares the in-flight promise", async () => {
    const oauth = new OAuthMock();
    const client = new OrchidClient({ fetch: new MockHttp().fetch, tokens: oauth });
    const [t1, t2, t3] = await Promise.all([
      client.refreshToken(),
      client.refreshToken(),
      delay(1).then(() => client.refreshToken()),
    ]);
    expect(t1).toBe(t2);
    expect(t2).toBe(t3);
    expect(oauth.totalRefreshes()).toBe(1);
  });

  test("refreshToken rejects when no token provider is configured", async () => {
    const client = new OrchidClient({ fetch: new MockHttp().fetch });
    await expect(client.refreshToken()).rejects.toThrow("No token provider configured");
  });
});

describe("chaos: hostile header and URL input", () => {
  test("CRLF in a custom header is rejected before dispatch", async () => {
    const http = new MockHttp();
    const client = new OrchidClient({ fetch: http.fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" }, maxRetries: 0 });
    await expect(client.getPlayTypes()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(http.count).toBe(0);
  });

  test("CRLF in the API key is rejected before dispatch", async () => {
    const http = new MockHttp();
    const client = new OrchidClient({ fetch: http.fetch, apiKey: "key\r\nInjected: 1", maxRetries: 0 });
    await expect(client.getPlayTypes()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(http.count).toBe(0);
  });

  test("path traversal stays on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://api.collegefootballdata.com" });
    const url = client.buildUrl("/games?../admin", { team: "../../etc/passwd" });
    expect(url.origin).toBe("https://api.collegefootballdata.com");
    expect(url.pathname).toBe("/games");
    expect(url.searchParams.get("team")).toBe("../../etc/passwd");
  });

  test("prototype-pollution style query keys are stored as plain params", () => {
    const client = new OrchidClient({ baseUrl: "https://api.collegefootballdata.com" });
    const query: Record<string, string> = {};
    Object.defineProperty(query, "__proto__", { value: "polluted", enumerable: true });
    Object.defineProperty(query, "constructor", { value: "x", enumerable: true });
    const url = client.buildUrl("/games", query);
    expect(url.searchParams.get("__proto__")).toBe("polluted");
    expect(url.searchParams.get("constructor")).toBe("x");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});
