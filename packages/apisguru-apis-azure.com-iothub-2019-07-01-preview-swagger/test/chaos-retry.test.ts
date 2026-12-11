import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions, type FetchLike } from "../src/client";
import { HUB, HUB_PARAMS } from "./fixtures";
import { empty, json, raw, withServer } from "./mock-server";

const BASE_DELAY = 1;

function client(baseUrl: string, extra: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, baseDelayMs: BASE_DELAY, maxRetries: 2, ...extra });
}

describe("chaos: 429 rate limiting and Retry-After", () => {
  test("honours a Retry-After header in seconds before retrying", async () => {
    await withServer(
      (_request, index) =>
        index === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "1" }) : json(HUB),
      async (server) => {
        const started = Date.now();
        const result = await client(server.baseUrl).iotHubResourceGet(HUB_PARAMS);
        const elapsed = Date.now() - started;
        expect(result).toEqual(HUB);
        expect(server.requests).toHaveLength(2);
        expect(elapsed).toBeGreaterThanOrEqual(900);
      }
    );
  });

  test("caps a hostile Retry-After with retryAfterMs", async () => {
    await withServer(
      (_request, index) =>
        index === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "3600" }) : json(HUB),
      async (server) => {
        const started = Date.now();
        await client(server.baseUrl, { retryAfterMs: 25 }).iotHubResourceGet(HUB_PARAMS);
        expect(Date.now() - started).toBeLessThan(1_000);
        expect(server.requests).toHaveLength(2);
      }
    );
  });

  test("falls back to exponential backoff when Retry-After is not numeric", async () => {
    await withServer(
      (_request, index) =>
        index < 3 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "later" }) : json(HUB),
      async (server) => {
        await client(server.baseUrl).iotHubResourceGet(HUB_PARAMS);
        expect(server.requests).toHaveLength(3);
      }
    );
  });

  test("surfaces the 429 ApiError with the parsed body once retries are exhausted", async () => {
    await withServer(
      () => json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" }),
      async (server) => {
        const error = await client(server.baseUrl, { maxRetries: 1 })
          .iotHubResourceGet(HUB_PARAMS)
          .catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(429);
          expect(error.body).toEqual({ code: "TooManyRequests", message: "slow down" });
        }
        expect(server.requests).toHaveLength(2);
      }
    );
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("retries a 502 and succeeds on the next attempt", async () => {
    await withServer(
      (_request, index) => (index === 1 ? json({ code: "BadGateway" }, 502) : json(HUB)),
      async (server) => {
        await expect(client(server.baseUrl).iotHubResourceGet(HUB_PARAMS)).resolves.toEqual(HUB);
        expect(server.requests).toHaveLength(2);
      }
    );
  });

  test("retries a 503 twice with maxRetries 2", async () => {
    await withServer(
      (_request, index) => (index < 3 ? json({ code: "Unavailable" }, 503) : json(HUB)),
      async (server) => {
        await client(server.baseUrl).iotHubResourceGet(HUB_PARAMS);
        expect(server.requests).toHaveLength(3);
      }
    );
  });

  test("surfaces a 504 gateway timeout after exhausting retries", async () => {
    await withServer(
      () => json({ code: "GatewayTimeout" }, 504),
      async (server) => {
        const error = await client(server.baseUrl, { maxRetries: 1 })
          .iotHubResourceGet(HUB_PARAMS)
          .catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(504);
        }
        expect(server.requests).toHaveLength(2);
      }
    );
  });

  test("keeps the same method, path and body across retries", async () => {
    await withServer(
      (_request, index) => (index === 1 ? json({ code: "BadGateway" }, 502) : json(HUB, 201)),
      async (server) => {
        await client(server.baseUrl).iotHubResourceCreateOrUpdate(HUB_PARAMS, HUB, {}, "etag");
        expect(server.requests).toHaveLength(2);
        expect(server.requests[0]?.method).toBe("PUT");
        expect(server.requests[1]?.method).toBe("PUT");
        expect(server.requests[0]?.path).toBe(server.requests[1]?.path);
        expect(server.requests[0]?.body).toBe(server.requests[1]?.body);
      }
    );
  });

  test("does not retry a non-retryable 400 client error", async () => {
    await withServer(
      () => json({ code: "BadRequest" }, 400),
      async (server) => {
        const error = await client(server.baseUrl)
          .iotHubResourceGet(HUB_PARAMS)
          .catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(400);
        }
        expect(server.requests).toHaveLength(1);
      }
    );
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    await withServer(
      () => raw('{"value": [', 200),
      async (server) => {
        await expect(client(server.baseUrl).iotHubResourceGet(HUB_PARAMS)).rejects.toThrow(
          "Malformed JSON response"
        );
        expect(server.requests).toHaveLength(1);
      }
    );
  });

  test("keeps the raw text body of a malformed error response", async () => {
    await withServer(
      () => raw("<html>upstream exploded</html>", 500),
      async (server) => {
        const error = await client(server.baseUrl)
          .iotHubResourceGet(HUB_PARAMS)
          .catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(500);
          expect(error.body).toBe("<html>upstream exploded</html>");
        }
        expect(server.requests).toHaveLength(1);
      }
    );
  });

  test("returns undefined for an empty 204 response", async () => {
    await withServer(
      () => empty(204),
      async (server) => {
        await expect(client(server.baseUrl).iotHubResourceDelete(HUB_PARAMS)).resolves.toBeUndefined();
        expect(server.requests[0]?.method).toBe("DELETE");
      }
    );
  });

  test("returns undefined for an empty 200 response", async () => {
    await withServer(
      () => new Response(null, { status: 200 }),
      async (server) => {
        await expect(client(server.baseUrl).iotHubResourceDelete(HUB_PARAMS)).resolves.toBeUndefined();
        expect(server.requests).toHaveLength(1);
      }
    );
  });
});

describe("chaos: AbortController timeouts", () => {
  test("a hanging server is aborted by the per-attempt timeout", async () => {
    await withServer(
      () => "hang",
      async (server) => {
        const error = await client(server.baseUrl, { timeoutMs: 20 })
          .iotHubResourceGet(HUB_PARAMS)
          .catch((err: unknown) => err);
        expect(error instanceof Error).toBe(true);
        expect((error as Error).message).toContain("aborted");
        expect(server.requests).toHaveLength(1);
      }
    );
  });

  test("an aborted attempt is never retried even with retries left", async () => {
    await withServer(
      () => "hang",
      async (server) => {
        await expect(
          client(server.baseUrl, { timeoutMs: 20, maxRetries: 3 }).iotHubResourceGet(HUB_PARAMS)
        ).rejects.toThrow("aborted");
        expect(server.requests).toHaveLength(1);
      }
    );
  });

  test("rejects promptly with the timeout instead of waiting forever", async () => {
    await withServer(
      () => "hang",
      async (server) => {
        const started = Date.now();
        await expect(
          client(server.baseUrl, { timeoutMs: 15, maxRetries: 2 }).iotHubResourceGet(HUB_PARAMS)
        ).rejects.toThrow("aborted");
        expect(Date.now() - started).toBeLessThan(2_000);
        expect(server.requests).toHaveLength(1);
      }
    );
  });

  test("forwards the caller abort signal", async () => {
    await withServer(
      () => "hang",
      async (server) => {
        const controller = new AbortController();
        const pending = client(server.baseUrl, { timeoutMs: 5_000 })
          .iotHubResourceGet(HUB_PARAMS, { signal: controller.signal })
          .catch((err: unknown) => err);
        setTimeout(() => controller.abort(), 10);
        const error = await pending;
        expect(error instanceof Error).toBe(true);
        expect((error as Error).message).toContain("aborted");
        expect(server.requests).toHaveLength(1);
      }
    );
  });

  test("a pre-aborted signal never reaches the network", async () => {
    await withServer(
      () => json(HUB),
      async (server) => {
        const controller = new AbortController();
        controller.abort();
        const fetchImpl: FetchLike = async (input, init) => {
          init?.signal?.throwIfAborted();
          return globalThis.fetch(input, init);
        };
        const aborted = client(server.baseUrl, { fetch: fetchImpl, maxRetries: 0 });
        await expect(
          aborted.iotHubResourceGet(HUB_PARAMS, { signal: controller.signal })
        ).rejects.toThrow("aborted");
        expect(server.requests).toHaveLength(0);
      }
    );
  });

  test("a network error without an abort is retried", async () => {
    let calls = 0;
    const flaky: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("socket hang up");
      }
      return new Response(JSON.stringify(HUB), { status: 200 });
    };
    const retrying = client("https://management.azure.com", { fetch: flaky, maxRetries: 2 });
    await expect(retrying.iotHubResourceGet(HUB_PARAMS)).resolves.toEqual(HUB);
    expect(calls).toBe(2);
  });
});
