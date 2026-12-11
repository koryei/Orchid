import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OxfordDictionariesClient, parseRetryAfter, type FetchLike } from "../src/client";

/**
 * Stateful chaos mock: a real `Bun.serve` HTTP server whose behaviour is decided
 * per request by a script function, so retries, backoff and aborts are exercised
 * against real sockets instead of a stubbed fetch.
 */

type Behaviour = (call: number, request: Request) => Response | Promise<Response>;

interface ChaosServer {
  readonly url: string;
  readonly calls: () => number;
  readonly stop: () => Promise<void>;
}

const servers: ChaosServer[] = [];

afterEach(async () => {
  while (servers.length > 0) {
    const server = servers.pop();
    if (server) {
      await server.stop();
    }
  }
});

function startChaos(behaviour: Behaviour): ChaosServer {
  let seen = 0;
  const listener = (request: Request): Response | Promise<Response> => {
    seen += 1;
    return behaviour(seen, request);
  };
  const server = Bun.serve({ port: 0, fetch: listener, development: false });
  const chaos: ChaosServer = {
    url: `http://127.0.0.1:${server.port}/api/v1`,
    calls: () => seen,
    stop: () => server.stop(true),
  };
  servers.push(chaos);
  return chaos;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function clientFor(chaos: ChaosServer, extra: Record<string, unknown> = {}): OxfordDictionariesClient {
  return new OxfordDictionariesClient({
    baseUrl: chaos.url,
    maxRetries: 2,
    baseDelayMs: 1,
    maxDelayMs: 50,
    timeoutMs: 2_000,
    ...extra,
  });
}

const filtersPayload = { results: { entries: ["definitions", "pronunciations"] } };

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After seconds is honoured then succeeds", async () => {
    const chaos = startChaos((call) =>
      call === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json(filtersPayload)
    );
    const started = Date.now();
    const filters = await clientFor(chaos).getFilters();
    expect(filters.results?.entries).toEqual(["definitions", "pronunciations"]);
    expect(chaos.calls()).toBe(2);
    expect(Date.now() - started).toBeLessThan(1_500);
  });

  test("429 Retry-After is capped by maxDelayMs so a hostile header cannot stall the run", async () => {
    const chaos = startChaos((call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "3600" }) : json(filtersPayload)
    );
    const started = Date.now();
    const filters = await clientFor(chaos, { maxDelayMs: 20 }).getFilters();
    expect(filters.results?.entries).toBeDefined();
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("429 without Retry-After falls back to linear backoff and then gives up", async () => {
    const chaos = startChaos(() => json({ error: "rate limited" }, 429));
    const error = await clientFor(chaos, { maxRetries: 2 }).getFilters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(chaos.calls()).toBe(3);
  });

  test("502 and 503 and 504 are retried until the service recovers", async () => {
    const chaos = startChaos((call) => {
      if (call === 1) return json({ error: "bad gateway" }, 502);
      if (call === 2) return json({ error: "unavailable" }, 503);
      if (call === 3) return json({ error: "gateway timeout" }, 504);
      return json(filtersPayload);
    });
    const filters = await clientFor(chaos, { maxRetries: 3 }).getFilters();
    expect(filters.results?.entries).toHaveLength(2);
    expect(chaos.calls()).toBe(4);
  });

  test("exhausting 503 retries surfaces the last ApiError body", async () => {
    const chaos = startChaos(() => json({ error: "still down" }, 503));
    const error = await clientFor(chaos, { maxRetries: 1 }).getFilters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "still down" });
    }
    expect(chaos.calls()).toBe(2);
  });

  test("500 is not retried while 429 is", async () => {
    const chaos = startChaos(() => json({ error: "boom" }, 500));
    await expect(clientFor(chaos, { maxRetries: 3 }).getFilters()).rejects.toThrow("HTTP 500");
    expect(chaos.calls()).toBe(1);
  });

  test("parseRetryAfter understands seconds, HTTP dates and garbage", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("2", now)).toBe(2_000);
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:05 GMT", now)).toBe(5_000);
    expect(parseRetryAfter("not-a-date", now)).toBeNull();
    expect(parseRetryAfter(null, now)).toBeNull();
    expect(parseRetryAfter("-1", now)).toBeNull();
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    const chaos = startChaos(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      return json(filtersPayload);
    });
    const started = Date.now();
    await expect(clientFor(chaos, { timeoutMs: 30, maxRetries: 0 }).getFilters()).rejects.toThrow(
      "Request timed out after 30ms"
    );
    expect(Date.now() - started).toBeLessThan(400);
  });

  test("a caller AbortController cancels an in-flight request", async () => {
    const chaos = startChaos(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      return json(filtersPayload);
    });
    const controller = new AbortController();
    const pending = clientFor(chaos, { maxRetries: 0 }).getFilters({ signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toThrow();
  });

  test("an already aborted signal rejects before any request is sent", async () => {
    const chaos = startChaos(() => json(filtersPayload));
    const controller = new AbortController();
    controller.abort();
    await expect(clientFor(chaos).getFilters({ signal: controller.signal })).rejects.toThrow();
    expect(chaos.calls()).toBe(0);
  });

  test("network failures are retried and then rethrown", async () => {
    let attempts = 0;
    const failing: FetchLike = async () => {
      attempts += 1;
      throw new TypeError("connection reset");
    };
    const client = new OxfordDictionariesClient({ fetch: failing, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getFilters()).rejects.toThrow("connection reset");
    expect(attempts).toBe(3);
  });

  test("network failures recover when a later attempt succeeds", async () => {
    let attempts = 0;
    const flaky: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("connection reset");
      }
      return json(filtersPayload);
    };
    const client = new OxfordDictionariesClient({ fetch: flaky, maxRetries: 2, baseDelayMs: 1 });
    const filters = await client.getFilters();
    expect(filters.results?.entries).toHaveLength(2);
    expect(attempts).toBe(2);
  });
});
