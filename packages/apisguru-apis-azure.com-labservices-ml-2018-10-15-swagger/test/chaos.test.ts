import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { SingleFlightTokenRefresher, createRefreshingFetch } from "../src/auth";
import { ACCOUNT_PARAMS, ACCOUNT_RESOURCE, ENV_PARAMS, SUB_ID } from "./fixtures";
import {
  empty,
  hangingFetch,
  json,
  rawText,
  sleepMs,
  startChaosServer,
  statefulFetch,
} from "./chaos";

describe("chaos: rate limits and transient outages", () => {
  test("429 waits for Retry-After before succeeding", async () => {
    const { fetch, calls } = statefulFetch((_call, index) =>
      index === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "1" }) : json(ACCOUNT_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const started = Date.now();
    const result = await client.labAccountsGet(ACCOUNT_PARAMS);
    expect(result).toEqual(ACCOUNT_RESOURCE);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("Retry-After is capped so a hostile header cannot stall the client", async () => {
    const { fetch, calls } = statefulFetch((_call, index) =>
      index === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "86400" }) : json(ACCOUNT_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const started = Date.now();
    await expect(client.labAccountsGet(ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT_RESOURCE);
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(calls).toHaveLength(2);
  });

  test("exhausting retries on a persistent 429 surfaces ApiError", async () => {
    const { fetch, calls } = statefulFetch(() =>
      json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.providerOperationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "TooManyRequests" } });
    }
    expect(calls).toHaveLength(3);
  });

  test("retries a 502 gateway error and then succeeds", async () => {
    const { fetch, calls } = statefulFetch((_call, index) =>
      index === 1 ? json({ error: { code: "BadGateway" } }, 502) : json(ACCOUNT_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.labAccountsGet(ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 twice before succeeding", async () => {
    const { fetch, calls } = statefulFetch((_call, index) =>
      index <= 2 ? json({ error: { code: "ServiceUnavailable" } }, 503) : json(ACCOUNT_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.labAccountsGet(ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT_RESOURCE);
    expect(calls).toHaveLength(3);
  });

  test("surfaces ApiError once 504 retries are exhausted", async () => {
    const { fetch, calls } = statefulFetch(() => json({ error: { code: "GatewayTimeout" } }, 504));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.labAccountsGet(ACCOUNT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry server errors that are not transient", async () => {
    const { fetch, calls } = statefulFetch(() => json({ error: { code: "InternalServerError" } }, 500));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.labAccountsGet(ACCOUNT_PARAMS)).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("backoff grows between network failures", async () => {
    const stamps: number[] = [];
    const fetchImpl: FetchLike = async () => {
      stamps.push(Date.now());
      throw new Error("connection reset");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 20, maxRetries: 2 });
    await expect(client.labAccountsGet(ACCOUNT_PARAMS)).rejects.toThrow("connection reset");
    expect(stamps).toHaveLength(3);
    const first = (stamps[1] ?? 0) - (stamps[0] ?? 0);
    const second = (stamps[2] ?? 0) - (stamps[1] ?? 0);
    expect(first).toBeGreaterThanOrEqual(15);
    expect(second).toBeGreaterThanOrEqual(first);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("aborts a hanging request through AbortController", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 });
    await expect(client.providerOperationsList()).rejects.toThrow("aborted");
  });

  test("retries after a timeout when retries remain", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      calls += 1;
      if (calls === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted by timeout")), { once: true });
        });
      }
      return Promise.resolve(json(ACCOUNT_RESOURCE));
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.labAccountsGet(ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT_RESOURCE);
    expect(calls).toBe(2);
  });

  test("a caller abort stops the request chain", async () => {
    const controller = new AbortController();
    let calls = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      calls += 1;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        controller.abort();
      });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 0 });
    await expect(
      client.labAccountsGet(ACCOUNT_PARAMS, {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(calls).toBe(1);
  });

  test("timeout does not leak an unhandled rejection", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 1, maxRetries: 0 });
    const error = await client.labAccountsGet(ACCOUNT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    await sleepMs(10);
  });
});

describe("chaos: corrupted payloads", () => {
  test("malformed JSON on a 200 response raises ApiError", async () => {
    const { fetch } = statefulFetch(() => rawText("{not-json"));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.providerOperationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.body).toBe("{not-json");
    }
  });

  test("malformed JSON on an error response keeps the raw body", async () => {
    const { fetch } = statefulFetch(() => rawText("<html>bad gateway</html>", 502));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.providerOperationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("an empty 204 resolves to undefined", async () => {
    const { fetch } = statefulFetch(() => empty(204));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.labAccountsDelete(ACCOUNT_PARAMS)).resolves.toBeUndefined();
  });

  test("an empty 200 resolves to undefined", async () => {
    const { fetch } = statefulFetch(() => empty(200));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.environmentsStart(ENV_PARAMS)).resolves.toBeUndefined();
  });

  test("a truncated body stream is retried and then succeeds", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        return new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('{"value":['));
              controller.error(new Error("truncated stream"));
            },
          }),
          { status: 200 }
        );
      }
      return json(ACCOUNT_RESOURCE);
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.labAccountsGet(ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT_RESOURCE);
    expect(calls).toBe(2);
  });
});

describe("chaos: OAuth single-flight refresh", () => {
  test("concurrent token reads collapse into one exchange", async () => {
    let exchanges = 0;
    const tokens = new SingleFlightTokenRefresher({
      fetchToken: async () => {
        exchanges += 1;
        await sleepMs(5);
        return "token-a";
      },
    });
    const results = await Promise.all(Array.from({ length: 8 }, () => tokens.getToken()));
    expect(exchanges).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(tokens.refreshes).toBe(1);
  });

  test("expiry is evaluated against the injected clock", async () => {
    let now = 0;
    const tokens = new SingleFlightTokenRefresher({
      fetchToken: async () => `t${now}`,
      now: () => now,
      ttlMs: 100,
    });
    expect(await tokens.getToken()).toBe("t0");
    now = 50;
    expect(await tokens.getToken()).toBe("t0");
    now = 150;
    expect(await tokens.getToken()).toBe("t150");
  });

  test("invalidate forces the next read to refresh", async () => {
    let exchanges = 0;
    const tokens = new SingleFlightTokenRefresher({
      fetchToken: async () => {
        exchanges += 1;
        return `token-${exchanges}`;
      },
    });
    expect(await tokens.getToken()).toBe("token-1");
    tokens.invalidate();
    expect(await tokens.getToken()).toBe("token-2");
    expect(exchanges).toBe(2);
  });

  test("a failed exchange rejects every joiner and permits a retry", async () => {
    let attempts = 0;
    const tokens = new SingleFlightTokenRefresher({
      fetchToken: async () => {
        attempts += 1;
        await sleepMs(1);
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "recovered";
      },
    });
    const settled = await Promise.allSettled([tokens.getToken(), tokens.getToken()]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    await expect(tokens.getToken()).resolves.toBe("recovered");
    expect(attempts).toBe(2);
  });

  test("concurrent 401 responses refresh once and replay", async () => {
    let exchanges = 0;
    const tokens = new SingleFlightTokenRefresher({
      fetchToken: async () => {
        exchanges += 1;
        await sleepMs(10);
        return "fresh";
      },
    });
    const baseFetch: FetchLike = async (_input, init) =>
      new Headers(init?.headers).get("Authorization") === "Bearer fresh"
        ? json(ACCOUNT_RESOURCE)
        : json({ error: { code: "Unauthorized" } }, 401);
    const client = new OrchidClient({ fetch: createRefreshingFetch(baseFetch, tokens), maxRetries: 0 });
    const results = await Promise.all(Array.from({ length: 6 }, () => client.labAccountsGet(ACCOUNT_PARAMS)));
    expect(results.every((entry) => entry.id === ACCOUNT_RESOURCE.id)).toBe(true);
    expect(exchanges).toBe(1);
  });
});

describe("chaos: local stateful HTTP server", () => {
  test("drives 429, 503 and 200 through a real socket", async () => {
    const server = startChaosServer([
      () => json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }),
      () => json({ error: { code: "ServiceUnavailable" } }, 503),
      () => json(ACCOUNT_RESOURCE),
    ]);
    try {
      const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
      await expect(client.labAccountsGet(ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT_RESOURCE);
      expect(server.hits).toHaveLength(3);
    } finally {
      server.stop();
    }
  });

  test("serves a malformed payload once and then a valid resource", async () => {
    const server = startChaosServer([() => rawText("{oops"), () => json(ACCOUNT_RESOURCE)]);
    try {
      const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
      await expect(client.labAccountsGet(ACCOUNT_PARAMS)).rejects.toThrow("Malformed JSON response");
      await expect(client.labAccountsGet(ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT_RESOURCE);
      expect(server.hits).toHaveLength(2);
    } finally {
      server.stop();
    }
  });

  test("relays an empty 204 for a delete", async () => {
    const server = startChaosServer([() => empty(204)]);
    try {
      const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
      await expect(client.labAccountsDelete(ACCOUNT_PARAMS)).resolves.toBeUndefined();
      expect(server.hits).toHaveLength(1);
    } finally {
      server.stop();
    }
  });
});

describe("chaos: hostile input", () => {
  test("request bodies cannot pollute Object.prototype", async () => {
    const { fetch, calls } = statefulFetch(() => json(ACCOUNT_RESOURCE));
    const client = new OrchidClient({ fetch });
    const payload = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await client.labAccountsUpdate(ACCOUNT_PARAMS, { properties: payload });
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(calls[0]?.body).toContain("__proto__");
  });

  test("encoded traversal in a path parameter is double encoded", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.LabServices/labaccounts", {
      subscriptionId: "%2e%2e%2fescape",
    });
    expect(url.pathname).not.toContain("..");
    expect(url.pathname).toContain("%252e%252e%252fescape");
  });

  test("CRLF in query values is percent-encoded", () => {
    const client = new OrchidClient();
    const url = client.buildUrl(
      "/subscriptions/{subscriptionId}/providers/Microsoft.LabServices/labaccounts",
      { subscriptionId: SUB_ID },
      { $filter: "a\r\nInjected: 1" }
    );
    expect(url.searchParams.get("$filter")).toBe("a\r\nInjected: 1");
    expect(url.toString()).not.toContain("\r");
    expect(url.toString()).not.toContain("\n");
  });
});
