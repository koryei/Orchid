import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { PROFILE_PARAMS, clientFor, delay, empty, json, startMock, text, type MockServer } from "./helpers/mock";

let mock: MockServer | undefined;

afterEach(() => {
  mock?.stop();
  mock = undefined;
});

function serve(handler: Parameters<typeof startMock>[0]): MockServer {
  mock?.stop();
  mock = startMock(handler);
  return mock;
}

describe("chaos: rate limiting", () => {
  test("429 with Retry-After is honoured then the request succeeds", async () => {
    let firstAt = 0;
    let gap = -1;
    const server = serve((_request, call) => {
      if (call === 1) {
        firstAt = Date.now();
        return json({ code: "RateLimited" }, 429, { "Retry-After": "1" });
      }
      gap = Date.now() - firstAt;
      return json({ value: [] });
    });
    const client = clientFor(server, { maxRetries: 2 });
    await expect(client.profilesList({ subscriptionId: "sub" })).resolves.toEqual({ value: [] });
    expect(server.calls()).toBe(2);
    expect(gap).toBeGreaterThanOrEqual(900);
  });

  test("429 without Retry-After falls back to linear backoff", async () => {
    const server = serve((_request, call) =>
      call < 3 ? json({ code: "RateLimited" }, 429) : json({ value: [{ name: "p" }] })
    );
    const client = clientFor(server, { maxRetries: 3, baseDelayMs: 2 });
    await expect(client.profilesList({ subscriptionId: "sub" })).resolves.toEqual({ value: [{ name: "p" }] });
    expect(server.calls()).toBe(3);
  });

  test("429 is surfaced as ApiError once retries are exhausted", async () => {
    const server = serve(() => json({ code: "RateLimited" }, 429, { "Retry-After": "0" }));
    const client = clientFor(server, { maxRetries: 1 });
    const error = await client.profilesList({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof ApiError ? error.status : 0).toBe(429);
    expect(server.calls()).toBe(2);
  });

  test("huge Retry-After is capped so a request cannot hang for hours", async () => {
    const server = serve((_request, call) =>
      call === 1 ? json({}, 429, { "Retry-After": "3600" }) : json({ value: [] })
    );
    const client = clientFor(server, { maxRetries: 2 });
    const started = Date.now();
    await expect(client.profilesList({ subscriptionId: "sub" })).resolves.toEqual({ value: [] });
    expect(Date.now() - started).toBeLessThan(4000);
    expect(server.calls()).toBe(2);
  });
});

describe("chaos: transient outages", () => {
  test("502 then 503 then 504 then success", async () => {
    const statuses = [502, 503, 504];
    const server = serve((_request, call) => {
      const status = statuses[call - 1];
      return status === undefined ? json({ value: [] }) : text("upstream down", status);
    });
    const client = clientFor(server, { maxRetries: 4, baseDelayMs: 1 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(server.calls()).toBe(4);
  });

  test("503 with a JSON error body keeps the parsed body on the final failure", async () => {
    const server = serve(() => json({ code: "ServiceUnavailable", message: "try later" }, 503));
    const client = clientFor(server, { maxRetries: 2 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof ApiError ? error.status : 0).toBe(503);
    expect(error instanceof ApiError ? error.body : undefined).toEqual({
      code: "ServiceUnavailable",
      message: "try later",
    });
    expect(server.calls()).toBe(3);
  });

  test("network failure is retried and then recovers", async () => {
    const server = serve(() => json({ value: [] }));
    let attempts = 0;
    const flaky: FetchLike = async (input, init) => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("connection reset");
      }
      return fetch(input, init);
    };
    const client = new OrchidClient({ baseUrl: server.url, fetch: flaky, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
    expect(server.calls()).toBe(1);
  });

  test("exhausted network failures surface the transport error", async () => {
    const failing: FetchLike = async () => {
      throw new Error("connection refused");
    };
    const client = new OrchidClient({ fetch: failing, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.operationsList()).rejects.toThrow("connection refused");
  });

  test("non-retryable 404 is not retried", async () => {
    const server = serve(() => json({ code: "NotFound" }, 404));
    const client = clientFor(server, { maxRetries: 3 });
    await expect(client.profilesGet(PROFILE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(server.calls()).toBe(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout fires when the server never answers", async () => {
    const server = serve(async () => {
      await delay(5000);
      return json({ value: [] });
    });
    const client = clientFor(server, { timeoutMs: 25 });
    const started = Date.now();
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof ApiError).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("timeout is retried and a slow-then-fast server succeeds", async () => {
    const server = serve(async (_request, call) => {
      if (call === 1) {
        await delay(5000);
      }
      return json({ value: [{ name: "fast" }] });
    });
    const client = clientFor(server, { timeoutMs: 25, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.operationsList()).resolves.toEqual({ value: [{ name: "fast" }] });
    expect(server.calls()).toBe(2);
  });

  test("caller signal aborts an in-flight request", async () => {
    const controller = new AbortController();
    const server = serve(async () => {
      await delay(5000);
      return json({ value: [] });
    });
    const client = clientFor(server, { timeoutMs: 10_000 });
    setTimeout(() => controller.abort(), 20);
    const error = await client.operationsList({}, { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });
});

describe("chaos: malformed payloads", () => {
  test("malformed JSON on a 200 surfaces as ApiError", async () => {
    const server = serve(() => text("{ broken json"));
    const client = clientFor(server);
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof ApiError ? error.message : "").toContain("Malformed JSON response");
  });

  test("malformed JSON on an error status keeps the raw text", async () => {
    const server = serve(() => text("<html>bad gateway</html>", 400));
    const client = clientFor(server);
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof ApiError ? error.status : 0).toBe(400);
    expect(error instanceof ApiError ? error.body : undefined).toBe("<html>bad gateway</html>");
  });

  test("truncated JSON stream from a chunked response is rejected", async () => {
    const server = serve(() => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"value":[{"name":"trun'));
          controller.close();
        },
      });
      return new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } });
    });
    const client = clientFor(server);
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("empty body on a 200 resolves to undefined", async () => {
    const server = serve(() => new Response(null, { status: 200 }));
    const client = clientFor(server);
    await expect(client.operationsList()).resolves.toBeUndefined();
  });

  test("empty 204 response resolves to undefined for a DELETE", async () => {
    const server = serve(() => empty(204));
    const client = clientFor(server);
    await expect(client.endpointsDelete({ ...PROFILE_PARAMS, endpointName: "endpoint1" })).resolves.toBeUndefined();
    expect(server.calls()).toBe(1);
  });

  test("204 with an empty body on a GET does not attempt to parse JSON", async () => {
    const server = serve(() => empty(204));
    const client = clientFor(server);
    await expect(client.profilesList({ subscriptionId: "sub" })).resolves.toBeUndefined();
  });

  test("JSON null body is preserved as null", async () => {
    const server = serve(() => json(null));
    const client = clientFor(server);
    await expect(client.operationsList()).resolves.toBeNull();
  });
});
