import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, createClient, type SemantriaClient } from "../src/client";
import {
  emptyResponse,
  hangResponse,
  jsonResponse,
  startChaosServer,
  textResponse,
  type ChaosServer,
} from "./chaos-harness";

const server: ChaosServer = startChaosServer();

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function client(options: { timeoutMs?: number; maxRetries?: number; baseDelayMs?: number } = {}): SemantriaClient {
  return createClient({
    baseUrl: server.baseUrl,
    apiKey: "chaos-key",
    apiSecret: "chaos-secret",
    baseDelayMs: 1,
    maxRetries: options.maxRetries ?? 2,
    timeoutMs: options.timeoutMs ?? 5_000,
    ...(options.baseDelayMs === undefined ? {} : { baseDelayMs: options.baseDelayMs }),
  });
}

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds and then succeeds", async () => {
    server.script([
      () => jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "1" }),
      () => jsonResponse({ api_version: "4.0" }),
    ]);
    const started = Date.now();
    const status = await client().getStatus();
    const elapsed = Date.now() - started;
    expect(status.api_version).toBe("4.0");
    expect(server.requests).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  test("caps an absurd Retry-After instead of sleeping for hours", async () => {
    server.script([
      () => jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "86400" }),
      () => jsonResponse({ api_version: "4.0" }),
    ]);
    const started = Date.now();
    const status = await client().getStatus();
    expect(status.api_version).toBe("4.0");
    expect(Date.now() - started).toBeLessThan(4_000);
  });

  test("falls back to exponential backoff when Retry-After is missing or junk", async () => {
    server.script([
      () => jsonResponse({ message: "rate limited" }, 429),
      () => jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "soon" }),
      () => jsonResponse({ api_version: "4.0" }),
    ]);
    const status = await client({ baseDelayMs: 5 }).getStatus();
    expect(status.api_version).toBe("4.0");
    expect(server.requests).toHaveLength(3);
  });

  test("surfaces ApiError with the 429 body once retries are exhausted", async () => {
    server.script([
      () => jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
      () => jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
    ]);
    const error = await client({ maxRetries: 1 }).getQueries().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "rate limited" });
    }
    expect(server.requests).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries a 502 then a 503 then a 504 before succeeding", async () => {
    server.script([
      () => textResponse("<html>bad gateway</html>", 502),
      () => textResponse("<html>unavailable</html>", 503, { "Retry-After": "0" }),
      () => textResponse("<html>timeout</html>", 504),
      () => jsonResponse([{ id: "q1" }]),
    ]);
    const queries = await client({ maxRetries: 3 }).getQueries();
    expect(queries).toEqual([{ id: "q1" }]);
    expect(server.requests).toHaveLength(4);
  });

  test("gives up with the last outage status and keeps the text body", async () => {
    server.script([
      () => textResponse("gateway down", 502),
      () => textResponse("gateway down", 502),
    ]);
    const error = await client({ maxRetries: 1 }).getTaxonomy().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("gateway down");
    }
    expect(server.requests).toHaveLength(2);
  });

  test("does not retry a 500 or a 400", async () => {
    server.script([() => jsonResponse({ message: "boom" }, 500), () => jsonResponse({ message: "bad" }, 400)]);
    await expect(client({ maxRetries: 3 }).getSubscription()).rejects.toThrow("HTTP 500");
    await expect(client({ maxRetries: 3 }).getSubscription()).rejects.toThrow("HTTP 400");
    expect(server.requests).toHaveLength(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request via AbortController and reports the timeout", async () => {
    server.script([() => hangResponse(1_000)]);
    const error = await client({ timeoutMs: 30, maxRetries: 0 }).getStatus().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).toContain("Request failed: GET /status.{content_type}");
    expect(server.requests).toHaveLength(1);
  });

  test("retries after a timeout and succeeds on the next attempt", async () => {
    server.script([() => hangResponse(1_000), () => jsonResponse({ api_version: "4.0" })]);
    const status = await client({ timeoutMs: 40, maxRetries: 1 }).getStatus();
    expect(status.api_version).toBe("4.0");
    expect(server.requests).toHaveLength(2);
  });

  test("does not retry a caller abort, even with retries left", async () => {
    server.script([() => hangResponse(1_000), () => jsonResponse({ api_version: "4.0" })]);
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 20);
    const error = await client({ timeoutMs: 5_000, maxRetries: 3 })
      .getStatus({}, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.requests).toHaveLength(1);
  });

  test("rejects immediately when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const error = await client().getPhrases({}, { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof Error ? error.message : "").toContain("aborted by caller");
    expect(server.requests).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    server.script([() => textResponse('{"api_version": "4.0"', 200, { "Content-Type": "application/json" })]);
    await expect(client({ maxRetries: 0 }).getStatus()).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for an empty 204 response", async () => {
    server.script([() => emptyResponse(204)]);
    const result = await client({ maxRetries: 0 }).deleteEntities();
    expect(result).toBeUndefined();
  });

  test("handles a 200 with an empty body without throwing", async () => {
    server.script([() => textResponse("", 200)]);
    const result = await client({ maxRetries: 0 }).getEntities();
    expect(result).toBeUndefined();
  });

  test("keeps malformed JSON from an error response as raw text", async () => {
    server.script([() => textResponse("{broken", 503, { "Content-Type": "application/json" })]);
    const error = await client({ maxRetries: 0 }).getFeatures().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("{broken");
    }
  });

  test("parses an XML body as text when the content type says so", async () => {
    server.script([() => textResponse("<status><api_version>4.0</api_version></status>", 200, { "Content-Type": "application/xml" })]);
    const result = await client({ maxRetries: 0 }).getStatus({ contentType: "xml" });
    expect(typeof result).toBe("string");
    expect(String(result)).toContain("api_version");
    expect(server.requests[0]?.url.pathname).toBe("/status.xml");
  });
});

describe("chaos: request shape under stress", () => {
  test("keeps the body and query parameters on every retried attempt", async () => {
    server.script([
      () => jsonResponse({ message: "busy" }, 503),
      () => jsonResponse({ id: "d1", status: "queued" }),
    ]);
    const doc = await client({ maxRetries: 1 }).queueDocument({ id: "d1", text: "great" }, { configId: "cfg-9" });
    expect(doc.status).toBe("queued");
    expect(server.requests).toHaveLength(2);
    for (const request of server.requests) {
      expect(request.method).toBe("POST");
      expect(request.headers.get("Content-Type")).toBe("application/json");
      expect(request.body).toBe('{"id":"d1","text":"great"}');
      expect(request.url.searchParams.get("config_id")).toBe("cfg-9");
      expect(request.url.searchParams.get("key")).toBe("chaos-key");
    }
  });

  test("never leaks credentials into the error message", async () => {
    server.script([() => jsonResponse({ message: "denied" }, 401)]);
    const error = await client().getStatus().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain("chaos-key");
    expect(message).not.toContain("chaos-secret");
  });
});
