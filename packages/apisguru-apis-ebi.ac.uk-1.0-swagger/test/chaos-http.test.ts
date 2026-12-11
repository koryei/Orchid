import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, CrossbarClient, type FetchLike } from "../src/client";

interface MockServer {
  baseUrl: string;
  hits: () => number;
  paths: () => string[];
  stop: () => void;
}

const live: MockServer[] = [];

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function text(body: string, status: number): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

/** Stateful local HTTP mock: the handler sees the request and the running hit count. */
function mockServer(handler: (request: Request, hit: number) => Response | Promise<Response>): MockServer {
  let hits = 0;
  const paths: string[] = [];
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      hits += 1;
      paths.push(new URL(request.url).pathname);
      return handler(request, hits);
    },
  });
  const mock: MockServer = {
    baseUrl: `http://127.0.0.1:${server.port}/Tools/crossbar`,
    hits: () => hits,
    paths: () => [...paths],
    stop: () => {
      server.stop(true);
    },
  };
  live.push(mock);
  return mock;
}

function hang(ms: number): Promise<Response> {
  return new Promise<Response>((resolve) => {
    setTimeout(() => resolve(json({ ok: true })), ms);
  });
}

afterEach(() => {
  while (live.length > 0) live.pop()?.stop();
});

describe("chaos: rate limits and transient outages", () => {
  test("recovers from a stateful 429 then serves the payload", async () => {
    const mock = mockServer((_request, hit) =>
      hit === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ targets: [{ accession: "P1" }] })
    );
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, baseDelayMs: 1 });
    await expect(client.getTargets()).resolves.toEqual({ targets: [{ accession: "P1" }] });
    expect(mock.hits()).toBe(2);
    expect(mock.paths()).toEqual(["/Tools/crossbar/targets", "/Tools/crossbar/targets"]);
  });

  test("waits the Retry-After delay in seconds before retrying", async () => {
    const mock = mockServer((_request, hit) =>
      hit === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json({ pageMeta: {} })
    );
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, baseDelayMs: 1 });
    const started = Date.now();
    await client.getTargets();
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    expect(mock.hits()).toBe(2);
  });

  test("falls back to exponential backoff when Retry-After is not numeric", async () => {
    const mock = mockServer((_request, hit) =>
      hit === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }) : json({})
    );
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, baseDelayMs: 5 });
    const started = Date.now();
    await client.getTargets();
    expect(Date.now() - started).toBeLessThan(900);
    expect(mock.hits()).toBe(2);
  });

  test("retries a 502, 503 and 504 sequence before succeeding", async () => {
    const mock = mockServer((_request, hit) => {
      if (hit === 1) return json({ message: "bad gateway" }, 502);
      if (hit === 2) return json({ message: "unavailable" }, 503);
      if (hit === 3) return json({ message: "timeout" }, 504);
      return json({ proteins: [] });
    });
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getProteins()).resolves.toEqual({ proteins: [] });
    expect(mock.hits()).toBe(4);
  });

  test("surfaces ApiError with the body once 504 retries are exhausted", async () => {
    const mock = mockServer(() => json({ code: 504, message: "gateway timeout" }, 504));
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTargets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toEqual({ code: 504, message: "gateway timeout" });
    }
    expect(mock.hits()).toBe(2);
  });

  test("does not retry a 500 server error", async () => {
    const mock = mockServer(() => json({ code: 500, message: "boom" }, 500));
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getTargets()).rejects.toThrow("HTTP 500");
    expect(mock.hits()).toBe(1);
  });

  test("does not retry a 404 and keeps the parsed error body", async () => {
    const mock = mockServer(() => json({ code: 404, message: "Not Found" }, 404));
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, maxRetries: 3 });
    const error = await client.getEfo({ label: ["asthma"] }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ code: 404, message: "Not Found" });
    }
    expect(mock.hits()).toBe(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request through the per-attempt AbortController", async () => {
    const mock = mockServer(() => hang(250));
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, timeoutMs: 20, maxRetries: 0 });
    await expect(client.getTargets()).rejects.toThrow("Request failed");
    expect(mock.hits()).toBe(1);
  });

  test("retries after a timed-out attempt and then succeeds", async () => {
    const mock = mockServer((_request, hit) => (hit === 1 ? hang(250) : json({ targets: [] })));
    const client = new CrossbarClient({
      fetch: fetch,
      baseUrl: mock.baseUrl,
      timeoutMs: 40,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    await expect(client.getTargets()).resolves.toEqual({ targets: [] });
    expect(mock.hits()).toBe(2);
  });

  test("aborts a pending request when the caller signal fires", async () => {
    const mock = mockServer(() => hang(250));
    const controller = new AbortController();
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, timeoutMs: 5_000, maxRetries: 0 });
    setTimeout(() => controller.abort(), 5);
    await expect(client.getTargets({}, { signal: controller.signal })).rejects.toThrow("Request failed");
    expect(mock.hits()).toBe(1);
  });

  test("stops retrying once the caller signal is aborted during backoff", async () => {
    const mock = mockServer(() => json({ message: "slow down" }, 429, { "Retry-After": "1" }));
    const controller = new AbortController();
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 3 });
    setTimeout(() => controller.abort(), 20);
    await expect(client.getTargets({}, { signal: controller.signal })).rejects.toThrow("Request failed");
    expect(mock.hits()).toBe(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const mock = mockServer(() => text("{not-json", 200));
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, maxRetries: 0 });
    const error = await client.getHpo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.message).toContain("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("keeps the raw text body when an error status returns malformed JSON", async () => {
    const mock = mockServer(() => text("<html>bad gateway</html>", 400));
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, maxRetries: 0 });
    const error = await client.getAssays().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("resolves undefined for an empty 204 response", async () => {
    const mock = mockServer(() => new Response(null, { status: 204 }));
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, maxRetries: 0 });
    await expect(client.getMolecules()).resolves.toBeUndefined();
    expect(mock.hits()).toBe(1);
  });

  test("resolves undefined for an empty 200 body", async () => {
    const mock = mockServer(() => new Response("", { status: 200 }));
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, maxRetries: 0 });
    await expect(client.getSubstances()).resolves.toBeUndefined();
  });
});

describe("chaos: network failures and concurrency", () => {
  test("retries a network failure and then succeeds", async () => {
    const mock = mockServer(() => json({ targets: [] }));
    let failures = 1;
    const flaky: FetchLike = async (input, init) => {
      if (failures > 0) {
        failures -= 1;
        throw new Error("ECONNRESET");
      }
      return fetch(input, init);
    };
    const client = new CrossbarClient({ fetch: flaky, baseUrl: mock.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getTargets()).resolves.toEqual({ targets: [] });
    expect(mock.hits()).toBe(1);
  });

  test("surfaces the network error once retries are exhausted", async () => {
    const failing: FetchLike = async () => {
      throw new Error("ECONNREFUSED");
    };
    const client = new CrossbarClient({ fetch: failing, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getTargets()).rejects.toThrow("ECONNREFUSED");
  });

  test("keeps 20 concurrent requests correct against a stateful 429 mock", async () => {
    const mock = mockServer((_request, hit) =>
      hit % 2 === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ targets: [] })
    );
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 8 });
    const results = await Promise.all(Array.from({ length: 20 }, () => client.getTargets()));
    expect(results).toHaveLength(20);
    expect(results.every((result) => Array.isArray(result.targets))).toBe(true);
    expect(mock.hits()).toBeGreaterThanOrEqual(20);
  });

  test("forwards the bearer credential to the live mock", async () => {
    const seen: (string | null)[] = [];
    const mock = mockServer((request) => {
      seen.push(request.headers.get("Authorization"));
      return json({ targets: [] });
    });
    const client = new CrossbarClient({ fetch: fetch, baseUrl: mock.baseUrl, token: "tok-123" });
    await client.getTargets();
    expect(seen).toEqual(["Bearer tok-123"]);
  });
});
