import { describe, expect, test } from "bun:test";
import { ApiError, PeeringClient } from "../src/client";
import { MockHttp, hang, jsonResponse, textResponse } from "./mock-http";

const PEER_ASN = { name: "peerAsnName", properties: { peerAsn: 65000 } };

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("honours Retry-After seconds and succeeds on the retry", async () => {
    const server = new MockHttp((_call, index) =>
      index === 1 ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "1" }) : jsonResponse(PEER_ASN)
    );
    const client = new PeeringClient({ fetch: server.fetch, maxRetries: 2, baseDelayMs: 1 });
    const started = performance.now();
    const result = await client.peerAsnsGet({ subscriptionId: "s", peerAsnName: "n" });
    expect(result.properties?.peerAsn).toBe(65000);
    expect(server.calls).toHaveLength(2);
    expect(performance.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("falls back to exponential backoff when Retry-After is absent", async () => {
    const server = new MockHttp((_call, index) =>
      index <= 2 ? jsonResponse({ message: "rate limited" }, 429) : jsonResponse({ value: [] })
    );
    const client = new PeeringClient({ fetch: server.fetch, maxRetries: 3, baseDelayMs: 2 });
    const result = await client.operationsList();
    expect(result.value).toEqual([]);
    expect(server.calls).toHaveLength(3);
  });

  test("caps a hostile Retry-After header instead of sleeping forever", async () => {
    const server = new MockHttp((_call, index) =>
      index === 1 ? jsonResponse({}, 429, { "Retry-After": "99999" }) : jsonResponse({ value: [] })
    );
    const client = new PeeringClient({ fetch: server.fetch, maxRetries: 1, baseDelayMs: 1 });
    const started = performance.now();
    await client.operationsList();
    expect(performance.now() - started).toBeLessThan(5_000);
    expect(server.calls).toHaveLength(2);
  });

  test("exhausted 429 retries surface ApiError with status 429", async () => {
    const server = new MockHttp(() => jsonResponse({ message: "still limited" }, 429, { "Retry-After": "0" }));
    const client = new PeeringClient({ fetch: server.fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.operationsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "still limited" });
    }
    expect(server.calls).toHaveLength(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} then succeeds`, async () => {
      const server = new MockHttp((_call, index) =>
        index === 1 ? textResponse("upstream down", status) : jsonResponse({ value: [] })
      );
      const client = new PeeringClient({ fetch: server.fetch, maxRetries: 2, baseDelayMs: 1 });
      const result = await client.operationsList();
      expect(result.value).toEqual([]);
      expect(server.calls).toHaveLength(2);
    });
  }

  test("does not retry 501 (not retryable)", async () => {
    const server = new MockHttp(() => textResponse("no", 501));
    const client = new PeeringClient({ fetch: server.fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 501");
    expect(server.calls).toHaveLength(1);
  });

  test("retries a network failure and then succeeds", async () => {
    const server = new MockHttp((_call, index) => {
      if (index === 1) {
        throw new Error("ECONNRESET");
      }
      return jsonResponse({ value: [] });
    });
    const client = new PeeringClient({ fetch: server.fetch, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.operationsList();
    expect(result.value).toEqual([]);
    expect(server.calls).toHaveLength(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("per-attempt timeout aborts a hung request", async () => {
    const server = new MockHttp((call) => hang(call.signal));
    const client = new PeeringClient({ fetch: server.fetch, timeoutMs: 20, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("aborted");
    expect(server.calls).toHaveLength(1);
  });

  test("a caller signal aborts an in-flight request", async () => {
    const server = new MockHttp((call) => hang(call.signal));
    const controller = new AbortController();
    const client = new PeeringClient({ fetch: server.fetch, timeoutMs: 5_000, maxRetries: 0 });
    const pending = client.operationsList({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    await expect(pending).rejects.toThrow("aborted");
  });

  test("an already aborted signal never issues a request", async () => {
    const server = new MockHttp(() => jsonResponse({ value: [] }));
    const controller = new AbortController();
    controller.abort();
    const client = new PeeringClient({ fetch: server.fetch });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow(
      "Request aborted by caller"
    );
    expect(server.calls).toHaveLength(0);
  });

  test("timeout is retried and can still succeed afterwards", async () => {
    const server = new MockHttp((call, index) => (index === 1 ? hang(call.signal) : jsonResponse({ value: [] })));
    const client = new PeeringClient({ fetch: server.fetch, timeoutMs: 20, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.operationsList();
    expect(result.value).toEqual([]);
    expect(server.calls).toHaveLength(2);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    const server = new MockHttp(() => textResponse("{not-json"));
    const client = new PeeringClient({ fetch: server.fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response is kept as text", async () => {
    const server = new MockHttp(() => textResponse("<html>bad gateway</html>", 400));
    const client = new PeeringClient({ fetch: server.fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("empty 204 response resolves to undefined", async () => {
    const server = new MockHttp(() => new Response(null, { status: 204 }));
    const client = new PeeringClient({ fetch: server.fetch });
    await expect(client.peeringsDelete({ subscriptionId: "s", resourceGroupName: "rg", peeringName: "p" })).resolves
      .toBeUndefined();
  });

  test("truncated JSON body is treated as malformed", async () => {
    const server = new MockHttp(() => textResponse('{"value": [{"name": "trun'));
    const client = new PeeringClient({ fetch: server.fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });
});
