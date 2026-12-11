import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions, type FetchLike } from "../src/client";
import { MockServer, type MockServerOptions } from "./mock-server";

let server: MockServer | null = null;

function start(options: MockServerOptions = {}): MockServer {
  server = new MockServer(options).start();
  return server;
}

function client(options: ClientOptions = {}): OrchidClient {
  const active = server;
  if (!active) {
    throw new Error("mock server not started");
  }
  return new OrchidClient({ baseUrl: active.baseUrl, baseDelayMs: 1, maxRetries: 2, ...options });
}

afterEach(() => {
  server?.stop();
  server = null;
});

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("waits for the Retry-After delay before retrying", async () => {
    const mock = start({
      script: [
        { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0.05" } },
        { kind: "json", status: 200, body: { status: "available" } },
      ],
    });
    const started = Date.now();
    const result = await client().health();
    const elapsed = Date.now() - started;
    expect(result).toEqual({ status: "available" });
    expect(mock.hits).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("recovers after two consecutive 429 responses", async () => {
    const mock = start({
      script: [
        { kind: "json", status: 429, body: { message: "one" }, headers: { "Retry-After": "0" } },
        { kind: "json", status: 429, body: { message: "two" }, headers: { "Retry-After": "0" } },
        { kind: "json", status: 200, body: { status: "available" } },
      ],
    });
    await expect(client({ maxRetries: 2 }).health()).resolves.toEqual({ status: "available" });
    expect(mock.hits).toHaveLength(3);
  });

  test("exhausts retries and surfaces the 429 ApiError body", async () => {
    const mock = start({ fallback: { kind: "json", status: 429, body: { message: "too many" } } });
    const error = await client({ maxRetries: 1 }).health().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "too many" });
    }
    expect(mock.hits).toHaveLength(2);
  });

  test("falls back to the linear base delay when Retry-After is absent", async () => {
    const mock = start({
      script: [
        { kind: "json", status: 429, body: { message: "slow down" } },
        { kind: "json", status: 200, body: { ok: true } },
      ],
    });
    const started = Date.now();
    await client({ baseDelayMs: 20 }).version();
    expect(Date.now() - started).toBeGreaterThanOrEqual(15);
    expect(mock.hits).toHaveLength(2);
  });

  test("honours an HTTP-date Retry-After in the past by retrying immediately", async () => {
    const mock = start({
      script: [
        {
          kind: "json",
          status: 429,
          body: { message: "slow down" },
          headers: { "Retry-After": new Date(Date.now() - 60_000).toUTCString() },
        },
        { kind: "json", status: 200, body: { status: "available" } },
      ],
    });
    const started = Date.now();
    await expect(client({ baseDelayMs: 1 }).health()).resolves.toEqual({ status: "available" });
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(mock.hits).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries a 502 and succeeds", async () => {
    const mock = start({
      script: [
        { kind: "text", status: 502, text: "<html>bad gateway</html>" },
        { kind: "json", status: 200, body: { results: [] } },
      ],
    });
    await expect(client().globalStats()).resolves.toEqual({ results: [] });
    expect(mock.hits).toHaveLength(2);
  });

  test("retries a 503 and succeeds", async () => {
    const mock = start({
      script: [
        { kind: "json", status: 503, body: { message: "unavailable" } },
        { kind: "json", status: 200, body: { version: "1.1.0" } },
      ],
    });
    await expect(client().version()).resolves.toEqual({ version: "1.1.0" });
    expect(mock.hits).toHaveLength(2);
  });

  test("retries a 504 and succeeds", async () => {
    const mock = start({
      script: [
        { kind: "empty", status: 504 },
        { kind: "json", status: 200, body: { uid: "books" } },
      ],
    });
    await expect(client().showIndex()).resolves.toEqual({ uid: "books" });
    expect(mock.hits).toHaveLength(2);
  });

  test("surfaces ApiError once a 503 outage outlasts the retry budget", async () => {
    const mock = start({ fallback: { kind: "json", status: 503, body: { message: "down" } } });
    const error = await client({ maxRetries: 3 }).globalStats().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(mock.hits).toHaveLength(4);
  });

  test("does not retry a plain 500 response", async () => {
    const mock = start({ fallback: { kind: "json", status: 500, body: { message: "boom" } } });
    await expect(client({ maxRetries: 3 }).globalStats()).rejects.toThrow("HTTP 500");
    expect(mock.hits).toHaveLength(1);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request at timeoutMs and does not retry it", async () => {
    const mock = start({ script: [{ kind: "hang", ms: 200 }], fallback: { kind: "json", status: 200, body: {} } });
    const started = Date.now();
    const error = await client({ timeoutMs: 30, maxRetries: 2 }).health().catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("timed out");
    }
    expect(Date.now() - started).toBeLessThan(190);
    expect(mock.hits).toHaveLength(1);
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const mock = start({ fallback: { kind: "json", status: 200, body: { status: "available" } } });
    const controller = new AbortController();
    controller.abort();
    const error = await client().health({ signal: controller.signal }).catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
    expect(mock.hits).toHaveLength(0);
  });

  test("propagates a caller abort mid-flight without retrying", async () => {
    const mock = start({ script: [{ kind: "hang", ms: 150 }], fallback: { kind: "json", status: 200, body: {} } });
    const controller = new AbortController();
    const pending = client({ maxRetries: 3 }).health({ signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    const error = await pending.catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
    expect(mock.hits).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    start({ fallback: { kind: "text", status: 200, text: '{"broken":' } });
    const error = await client().health().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Malformed JSON");
      expect(error.status).toBe(200);
    }
  });

  test("keeps the raw text body of a malformed error response", async () => {
    start({ fallback: { kind: "text", status: 400, text: "<not-json>" } });
    const error = await client().health().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<not-json>");
    }
  });

  test("resolves undefined for an empty 204 response", async () => {
    start({ fallback: { kind: "empty", status: 204 } });
    await expect(client().deleteAllDocuments()).resolves.toBeUndefined();
  });

  test("resolves undefined for an empty 200 response", async () => {
    start({ fallback: { kind: "empty", status: 200 } });
    await expect(client().createADump()).resolves.toBeUndefined();
  });

  test("retries a truncated stream body once the server recovers", async () => {
    const mock = start({
      script: [
        { kind: "text", status: 503, text: "" },
        { kind: "json", status: 200, body: { hits: [{ id: 1 }] } },
      ],
    });
    await expect(client().searchInIndex({ q: "pride" })).resolves.toEqual({ hits: [{ id: 1 }] });
    expect(mock.hits).toHaveLength(2);
    expect(mock.hits[0]?.search).toBe("?q=pride");
  });
});

describe("chaos: connection resets", () => {
  test("retries a thrown transport error and then succeeds", async () => {
    const mock = start({ fallback: { kind: "json", status: 200, body: { status: "available" } } });
    let first = true;
    const flaky: FetchLike = async (input, init) => {
      if (first) {
        first = false;
        throw new TypeError("socket hang up");
      }
      return fetch(input, init);
    };
    await expect(client({ fetch: flaky }).health()).resolves.toEqual({ status: "available" });
    expect(mock.hits).toHaveLength(1);
  });

  test("rethrows the transport error once retries are exhausted", async () => {
    start({});
    const broken: FetchLike = async () => {
      throw new TypeError("connection refused");
    };
    await expect(client({ fetch: broken, maxRetries: 1 }).health()).rejects.toThrow("connection refused");
  });
});
