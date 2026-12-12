import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, TimeoutError, parseRetryAfter, type FetchLike, type QueryValue } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  GROUPS,
  IPS,
  METRICS,
  SERVICES,
  SLO,
  SNOOZES,
  TIME_SERIES,
  UPTIME_CONFIGS,
  empty,
  hangingFetch,
  json,
  statefulFetch,
} from "./helpers";

describe("stateful chaos mock HTTP", () => {
  test("429 with Retry-After recovers on the next attempt", async () => {
    const { fetch, calls } = statefulFetch(({ index }) =>
      index === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": "0" }) : json({ services: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.call<{ services: unknown[] }>("GET", SERVICES);
    expect(result.services).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("429 Retry-After is capped by maxRetryAfterMs", async () => {
    const { fetch } = statefulFetch(({ index }) =>
      index === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": "30" }) : json({ snoozes: [] })
    );
    const client = new OrchidClient({ fetch, maxRetryAfterMs: 5, maxRetries: 1 });
    const started = Date.now();
    const result = await client.call<{ snoozes: unknown[] }>("GET", SNOOZES);
    expect(result.snoozes).toEqual([]);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("429 surfaces ApiError with the parsed body once retries are exhausted", async () => {
    const { fetch, calls } = statefulFetch(() => json({ error: { code: 429, status: "RESOURCE_EXHAUSTED" } }, 429));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("GET", GROUPS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: 429, status: "RESOURCE_EXHAUSTED" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("502 transient outage is retried and then succeeds", async () => {
    const { fetch, calls } = statefulFetch(({ index }) =>
      index < 3 ? json({ error: { code: 502 } }, 502) : json({ group: [{ name: "g1" }] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.call<{ group: { name: string }[] }>("GET", GROUPS);
    expect(result.group[0]?.name).toBe("g1");
    expect(calls).toHaveLength(3);
  });

  test("503 is retried until it succeeds", async () => {
    const { fetch, calls } = statefulFetch(({ index }) =>
      index === 1 ? json({ error: { code: 503 } }, 503) : json({ metricDescriptors: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await client.call("GET", METRICS);
    expect(calls).toHaveLength(2);
  });

  test("504 exhausts retries and throws ApiError", async () => {
    const { fetch, calls } = statefulFetch(() => json({ error: { code: 504 } }, 504));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("GET", UPTIME_CONFIGS)).rejects.toThrow("HTTP 504");
    expect(calls).toHaveLength(3);
  });

  test("Retry-After HTTP-date is honoured by the retry scheduler", async () => {
    const future = new Date(Date.now() + 60_000).toUTCString();
    const { fetch } = statefulFetch(({ index }) =>
      index === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": future }) : json({ services: [] })
    );
    const client = new OrchidClient({ fetch, maxRetryAfterMs: 5, maxRetries: 1 });
    const started = Date.now();
    await client.call("GET", SERVICES);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("parseRetryAfter understands seconds, HTTP-dates and garbage", () => {
    const now = Date.parse("2024-05-01T00:00:00Z");
    expect(parseRetryAfter("2", now)).toBe(2000);
    expect(parseRetryAfter("1.5", now)).toBe(1500);
    expect(parseRetryAfter("Wed, 01 May 2024 00:00:30 GMT", now)).toBe(30_000);
    expect(parseRetryAfter("not-a-date", now)).toBeNull();
    expect(parseRetryAfter(null, now)).toBeNull();
    expect(parseRetryAfter("  ", now)).toBeNull();
  });

  test("AbortController timeout raises TimeoutError", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 });
    const error = await client.call("GET", IPS).catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timeoutMs).toBe(5);
    }
  });

  test("caller AbortSignal cancels an in-flight request", async () => {
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 1000, maxRetries: 0 });
    const pending = client.call("GET", IPS, {}, undefined, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });

  test("already-aborted caller signal short-circuits before fetch", async () => {
    const { fetch, calls } = statefulFetch(() => json({}));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch, timeoutMs: 25, maxRetries: 0 });
    await expect(client.call("GET", IPS, {}, undefined, { signal: controller.signal })).rejects.toThrow("timed out");
    expect(calls).toHaveLength(0);
  });

  test("malformed JSON on a 200 response is rejected", async () => {
    const { fetch } = statefulFetch(() => new Response("{oops", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("GET", IPS)).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response keeps raw text as the error body", async () => {
    const { fetch } = statefulFetch(() => new Response("<html>bad gateway</html>", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.call("GET", IPS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("empty 204 response resolves to undefined", async () => {
    const { fetch } = statefulFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    const result = await client.call("DELETE", SLO);
    expect(result).toBeUndefined();
  });

  test("empty 200 body resolves to undefined", async () => {
    const { fetch } = statefulFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.call("POST", TIME_SERIES, {}, { timeSeries: [] });
    expect(result).toBeUndefined();
  });

  test("network failures are retried before succeeding", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("connection reset");
      }
      return json({ uptimeCheckIps: [] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.call<{ uptimeCheckIps: unknown[] }>("GET", IPS);
    expect(result.uptimeCheckIps).toEqual([]);
    expect(attempts).toBe(2);
  });

  test("network failures rethrow the original error once retries are exhausted", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      throw new TypeError("socket hang up");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.call("GET", IPS)).rejects.toThrow("socket hang up");
    expect(attempts).toBe(2);
  });

  test("CRLF header injection is rejected", async () => {
    const { fetch, calls } = statefulFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.call("GET", IPS)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("path traversal segments are rejected", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v3/../admin")).toThrow("Path traversal");
    await expect(client.call("GET", `/v3/${encodeURIComponent("..")}`)).rejects.toThrow("Path traversal");
    expect(() => client.buildUrl("/v3/")).not.toThrow();
  });

  test("query values do not pollute Object.prototype", async () => {
    const { fetch, calls } = statefulFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const query = JSON.parse('{"__proto__":"polluted","constructor":"ctor"}') as Record<string, QueryValue>;
    await client.call("GET", IPS, {}, undefined, { query });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("__proto__")).toBe("polluted");
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.getPrototypeOf(probe)).toBe(Object.prototype);
  });

  test("stateful pagination walks every page while surviving an injected 429", async () => {
    const pages: readonly Record<string, unknown>[] = [
      { timeSeries: [{ metric: { type: "a" } }], nextPageToken: "p2" },
      { timeSeries: [{ metric: { type: "b" } }], nextPageToken: "p3" },
      { timeSeries: [{ metric: { type: "c" } }] },
    ];
    let page = 0;
    let injected = false;
    const { fetch, calls } = statefulFetch(({ url }) => {
      const token = url.searchParams.get("pageToken");
      if (token === "p2" && !injected) {
        injected = true;
        return json({ error: { code: 429 } }, 429, { "Retry-After": "0" });
      }
      const current = pages[page] ?? {};
      page += 1;
      return json(current);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const seen: string[] = [];
    let token: string | undefined;
    do {
      const response = await client.call<{ timeSeries?: { metric?: { type?: string } }[]; nextPageToken?: string }>(
        "GET",
        TIME_SERIES,
        { pageToken: token }
      );
      for (const series of response.timeSeries ?? []) {
        seen.push(String(series.metric?.type));
      }
      token = response.nextPageToken;
    } while (token !== undefined);
    expect(seen).toEqual(["a", "b", "c"]);
    expect(calls).toHaveLength(4);
  });
});
