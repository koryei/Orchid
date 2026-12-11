import { afterEach, describe, expect, test } from "bun:test";
import { AppConfigurationClient, ApiError, type FetchLike } from "../src/client";
import { jsonResponse, startChaos, textResponse, truncated, type ChaosHandler, type ChaosServer } from "./chaos-server";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "myResourceGroup";
const STORE = "contoso";

interface Seen {
  url: string;
  method: string;
  authorization: string | null;
  accept: string | null;
}

const started: ChaosServer[] = [];

function chaos(handler: ChaosHandler): ChaosServer {
  const server = startChaos(handler);
  started.push(server);
  return server;
}

afterEach(() => {
  for (const server of started) {
    server.stop();
  }
  started.length = 0;
});

describe("chaos: stateful rate limits and transient outages", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    const server = chaos((call) =>
      call === 1 ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" }) : jsonResponse({ value: [] })
    );
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listConfigurationStores(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(server.calls()).toBe(2);
  });

  test("429 honours the Retry-After delay in seconds", async () => {
    const server = chaos((call) =>
      call === 1 ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "1" }) : jsonResponse({ value: [] })
    );
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl, maxRetries: 1 });
    const start = performance.now();
    await client.listOperations();
    const elapsed = performance.now() - start;
    expect(server.calls()).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  test("exhausted 429 surfaces ApiError with the parsed body", async () => {
    const server = chaos(() => jsonResponse({ code: "TooManyRequests", message: "later" }, 429, { "Retry-After": "0" }));
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", message: "later" });
    }
    expect(server.calls()).toBe(2);
  });

  test("502 gateway failure is retried", async () => {
    const server = chaos((call) => (call === 1 ? textResponse("bad gateway", 502) : jsonResponse({ value: [] })));
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(server.calls()).toBe(2);
  });

  test("503 then 504 then success needs two retries", async () => {
    const server = chaos((call) =>
      call === 1
        ? textResponse("unavailable", 503)
        : call === 2
          ? textResponse("timeout", 504)
          : jsonResponse({ value: [] })
    );
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(server.calls()).toBe(3);
  });

  test("500 is not retried", async () => {
    const server = chaos(() => jsonResponse({ code: "Internal" }, 500));
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
    }
    expect(server.calls()).toBe(1);
  });

  test("a network failure is retried and then succeeds", async () => {
    const server = chaos(() => jsonResponse({ value: [] }));
    let failures = 1;
    const flakyFetch: FetchLike = async (input, init) => {
      if (failures > 0) {
        failures -= 1;
        throw new Error("socket hang up");
      }
      return globalThis.fetch(input, init);
    };
    const client = new AppConfigurationClient({
      baseUrl: server.baseUrl,
      fetch: flakyFetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(server.calls()).toBe(1);
  });

  test("retries preserve method, path, api-version and authorization", async () => {
    const seen: Seen[] = [];
    const server = chaos((call, request) => {
      seen.push({
        url: request.url,
        method: request.method,
        authorization: request.headers.get("Authorization"),
        accept: request.headers.get("Accept"),
      });
      return call < 3 ? textResponse("unavailable", 503) : jsonResponse({ value: [] });
    });
    const client = new AppConfigurationClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      maxRetries: 2,
      token: "chaos-token",
    });
    await client.getConfigurationStore(SUBSCRIPTION, RESOURCE_GROUP, STORE);
    expect(seen).toHaveLength(3);
    for (const request of seen) {
      const url = new URL(request.url);
      expect(request.method).toBe("GET");
      expect(url.pathname.endsWith(`/configurationStores/${STORE}`)).toBe(true);
      expect(url.searchParams.get("api-version")).toBe("2019-11-01-preview");
      expect(request.authorization).toBe("Bearer chaos-token");
      expect(request.accept).toBe("application/json");
    }
  });
});

describe("chaos: hostile and empty response bodies", () => {
  test("an empty 204 body resolves undefined", async () => {
    const server = chaos(() => new Response(null, { status: 204 }));
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl });
    await expect(client.deleteConfigurationStore(SUBSCRIPTION, RESOURCE_GROUP, STORE)).resolves.toBeUndefined();
    expect(server.calls()).toBe(1);
  });

  test("a 200 with an empty body resolves undefined", async () => {
    const server = chaos(() => new Response("", { status: 200 }));
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl });
    await expect(client.listOperations()).resolves.toBeUndefined();
  });

  test("malformed JSON on a 200 becomes a redacted ApiError", async () => {
    const server = chaos(() => textResponse('{"value": ['));
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl, maxRetries: 0, token: "body-secret" });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("malformed JSON on a 500 keeps the raw text body", async () => {
    const server = chaos(() => textResponse("upstream exploded", 500));
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("prototype-polluting response keys are dropped", async () => {
    const server = chaos(() => jsonResponse(JSON.parse('{"__proto__":{"polluted":true},"value":[{"name":"ok"}]}')));
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl });
    const result = (await client.listOperations()) as Record<string, unknown>;
    expect(Object.keys(result)).toEqual(["value"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("a truncated response body is refused as malformed JSON", async () => {
    const server = chaos(() => truncated('{"value": ['));
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("Malformed JSON response");
    }
    expect(server.calls()).toBe(1);
  });

  test("a large but valid JSON body is decoded intact", async () => {
    const value = Array.from({ length: 500 }, (_entry, index) => ({ name: `op-${index}` }));
    const server = chaos(() => jsonResponse({ value }));
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl });
    const result = await client.listOperations();
    expect(result.value).toHaveLength(500);
    expect(result.value?.[499]?.name).toBe("op-499");
  });

  test("a non-JSON error body is surfaced verbatim in the ApiError", async () => {
    const server = chaos(() => textResponse("denied by gateway", 403));
    const client = new AppConfigurationClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.body).toBe("denied by gateway");
    }
  });
});
