import { afterEach, describe, expect, test } from "bun:test";
import { OrchidClient, type ClientOptions } from "../src/client";
import {
  delay,
  failure,
  flakyFetch,
  jsonResponse,
  messageOf,
  startMock,
  type MockServer,
} from "./chaos-server";

const SCOPE = { subscriptionId: "subid", resourceGroupName: "rg", accountName: "sampleacct" };
const PAYLOAD = { value: [{ name: "Microsoft.Batch/operations/read" }] };

let server: MockServer | null = null;

afterEach(() => {
  server?.stop();
  server = null;
});

function client(origin: string, options: ClientOptions = {}): OrchidClient {
  return new OrchidClient({ baseUrl: origin, baseDelayMs: 1, ...options });
}

describe("rate limiting", () => {
  test("honours a Retry-After header in seconds before retrying a 429", async () => {
    server = startMock((_call, index) =>
      index === 0
        ? jsonResponse({ code: "TooManyRequests" }, 429, { "Retry-After": "1" })
        : jsonResponse(PAYLOAD)
    );
    const started = Date.now();
    const result = await client(server.origin, { maxRetries: 2 }).operationsList();
    const elapsed = Date.now() - started;
    expect(result).toEqual(PAYLOAD);
    expect(server.calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(950);
  });

  test("falls back to exponential base delay when Retry-After is absent", async () => {
    server = startMock((_call, index) =>
      index < 2 ? jsonResponse({ code: "TooManyRequests" }, 429) : jsonResponse(PAYLOAD)
    );
    const result = await client(server.origin, { maxRetries: 3, baseDelayMs: 5 }).operationsList();
    expect(result).toEqual(PAYLOAD);
    expect(server.calls).toHaveLength(3);
  });

  test("surfaces the 429 ApiError once retries are exhausted", async () => {
    server = startMock(() => jsonResponse({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const error = await failure(client(server.origin, { maxRetries: 1 }).operationsList());
    expect(error instanceof Error).toBe(true);
    expect(messageOf(error)).toContain("HTTP 429");
    expect(server.calls).toHaveLength(2);
  });

  test("caps a hostile Retry-After value instead of sleeping for hours", async () => {
    server = startMock((_call, index) =>
      index === 0
        ? jsonResponse({ code: "TooManyRequests" }, 429, { "Retry-After": "86400" })
        : jsonResponse(PAYLOAD)
    );
    const started = Date.now();
    const result = await client(server.origin, { maxRetries: 2 }).operationsList();
    expect(result).toEqual(PAYLOAD);
    expect(Date.now() - started).toBeLessThan(5000);
  });
});

describe("transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries a ${status} outage and then succeeds`, async () => {
      server = startMock((_call, index) =>
        index < 2 ? jsonResponse({ code: "Unavailable" }, status) : jsonResponse(PAYLOAD)
      );
      const result = await client(server.origin, { maxRetries: 3 }).operationsList();
      expect(result).toEqual(PAYLOAD);
      expect(server.calls).toHaveLength(3);
    });
  }

  test("does not retry a 400 or a 500", async () => {
    server = startMock((call) => jsonResponse({ code: "BadRequest", path: call.pathname }, 400));
    const error = await failure(client(server.origin, { maxRetries: 3 }).operationsList());
    expect(messageOf(error)).toContain("HTTP 400");
    expect(server.calls).toHaveLength(1);
    server.stop();
    server = startMock(() => jsonResponse({ code: "InternalError" }, 500));
    const fatal = await failure(client(server.origin, { maxRetries: 3 }).operationsList());
    expect(messageOf(fatal)).toContain("HTTP 500");
    expect(server.calls).toHaveLength(1);
  });

  test("recovers from a dropped connection on the first attempt", async () => {
    server = startMock(() => jsonResponse(PAYLOAD));
    const flaky = flakyFetch(1);
    const result = await client(server.origin, { maxRetries: 2, fetch: flaky }).operationsList();
    expect(result).toEqual(PAYLOAD);
    expect(server.calls).toHaveLength(1);
  });

  test("gives up after repeated dropped connections", async () => {
    server = startMock(() => jsonResponse(PAYLOAD));
    const error = await failure(
      client(server.origin, { maxRetries: 1, fetch: flakyFetch(5) }).operationsList()
    );
    expect(messageOf(error)).toContain("socket hang up");
    expect(server.calls).toHaveLength(0);
  });
});

describe("timeouts and aborts", () => {
  test("aborts a hanging response with AbortController and then retries", async () => {
    server = startMock(async (_call, index) => {
      if (index === 0) {
        await delay(400);
      }
      return jsonResponse(PAYLOAD);
    });
    const result = await client(server.origin, { timeoutMs: 50, maxRetries: 2 }).operationsList();
    expect(result).toEqual(PAYLOAD);
    expect(server.calls).toHaveLength(2);
  });

  test("reports a timeout error when every attempt hangs", async () => {
    server = startMock(async () => {
      await delay(400);
      return jsonResponse(PAYLOAD);
    });
    const started = Date.now();
    const error = await failure(
      client(server.origin, { timeoutMs: 40, maxRetries: 0 }).operationsList()
    );
    expect(messageOf(error).toLowerCase()).toContain("failed");
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("keeps the client usable after a timeout", async () => {
    let hang = true;
    server = startMock(async () => {
      if (hang) {
        await delay(300);
      }
      return jsonResponse(PAYLOAD);
    });
    const sdk = client(server.origin, { timeoutMs: 40, maxRetries: 0 });
    await failure(sdk.operationsList());
    hang = false;
    await expect(sdk.operationsList()).resolves.toEqual(PAYLOAD);
  });
});

describe("malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200", async () => {
    server = startMock(() => new Response('{"value": [', { status: 200 }));
    const error = await failure(client(server.origin, { maxRetries: 0 }).operationsList());
    expect(messageOf(error)).toContain("Malformed JSON response");
  });

  test("keeps the raw text of a malformed error body", async () => {
    server = startMock(() => new Response("<html>gateway error</html>", { status: 400 }));
    const error = await failure(client(server.origin, { maxRetries: 0 }).operationsList());
    expect(messageOf(error)).toContain("HTTP 400");
    const body = (error as { body?: unknown }).body;
    expect(String(body)).toContain("gateway error");
  });

  test("accepts an empty 204 for a DELETE", async () => {
    server = startMock(() => new Response(null, { status: 204 }));
    const result = await client(server.origin).batchAccountDelete(SCOPE);
    expect(result).toBeUndefined();
    expect(server.calls[0]?.method).toBe("DELETE");
  });

  test("accepts an empty 200 body", async () => {
    server = startMock(() => new Response("", { status: 200 }));
    await expect(client(server.origin).operationsList()).resolves.toBeUndefined();
  });

  test("rejects a body that exceeds the JSON size ceiling", async () => {
    server = startMock(
      () => new Response(JSON.stringify({ blob: "a".repeat(4_100_000) }), { status: 200 })
    );
    const error = await failure(client(server.origin, { maxRetries: 0 }).operationsList());
    expect(messageOf(error)).toContain("Response body too large");
  });
});
