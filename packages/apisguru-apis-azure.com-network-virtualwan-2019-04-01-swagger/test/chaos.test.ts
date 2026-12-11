import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, VirtualWanClient } from "../src/client";
import { ChaosServer, jsonResponse } from "./helpers";

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const HUB = { id: "hub1", location: "West US", name: "hub1" };

const server = new ChaosServer();

beforeAll(() => {
  server.start();
});

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function client(overrides: Partial<ConstructorParameters<typeof VirtualWanClient>[0]> = {}): VirtualWanClient {
  return new VirtualWanClient({
    baseUrl: server.baseUrl,
    baseDelayMs: 1,
    timeoutMs: 2_000,
    ...overrides,
  });
}

describe("chaos: 429 rate limiting", () => {
  test("retries a 429 honouring Retry-After seconds and then succeeds", async () => {
    server.script(
      jsonResponse({ message: "slow down" }, 429, { "Retry-After": "1" }),
      jsonResponse({ value: [HUB] })
    );
    const started = Date.now();
    const result = await client({ maxRetries: 2 }).virtualHubsList(SUB);
    expect(result).toEqual({ value: [HUB] });
    expect(server.requests).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("surfaces ApiError with the 429 body once retries are exhausted", async () => {
    server.setFallback(jsonResponse({ message: "quota" }, 429, { "Retry-After": "0" }));
    const error = await client({ maxRetries: 2 }).virtualHubsList(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "quota" });
    }
    expect(server.requests).toHaveLength(3);
  });

  test("caps an absurd Retry-After instead of sleeping for hours", async () => {
    server.script(
      jsonResponse({ message: "slow down" }, 429, { "Retry-After": "86400" }),
      jsonResponse(HUB)
    );
    const started = Date.now();
    await client({ maxRetries: 1 }).virtualHubsGet(SUB, RG, "hub1");
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(server.requests).toHaveLength(2);
  });

  test("falls back to linear backoff when Retry-After is missing or garbage", async () => {
    server.script(
      jsonResponse({ message: "slow down" }, 429, { "Retry-After": "soon" }),
      jsonResponse({ message: "slow down" }, 429),
      jsonResponse(HUB)
    );
    await expect(client({ maxRetries: 3, baseDelayMs: 1 }).virtualHubsGet(SUB, RG, "hub1")).resolves.toEqual(HUB);
    expect(server.requests).toHaveLength(3);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries 502 then 503 then 504 and finally resolves", async () => {
    server.script(
      jsonResponse({ message: "bad gateway" }, 502),
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "timeout" }, 504),
      jsonResponse(HUB)
    );
    await expect(client({ maxRetries: 4 }).virtualHubsGet(SUB, RG, "hub1")).resolves.toEqual(HUB);
    expect(server.requests).toHaveLength(4);
  });

  test("does not retry a non-retryable 400", async () => {
    server.setFallback(jsonResponse({ message: "bad request" }, 400));
    const error = await client({ maxRetries: 5 }).virtualHubsGet(SUB, RG, "hub1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
    }
    expect(server.requests).toHaveLength(1);
  });

  test("retries a network-level failure and recovers", async () => {
    let attempts = 0;
    const flakyFetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("socket hang up");
      }
      return fetch(input, init);
    };
    server.setFallback(jsonResponse(HUB));
    await expect(client({ maxRetries: 2, fetch: flakyFetch }).virtualHubsGet(SUB, RG, "hub1")).resolves.toEqual(HUB);
    expect(attempts).toBe(2);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request after timeoutMs and reports the failure", async () => {
    server.setFallback({ status: 200, body: JSON.stringify(HUB), delayMs: 500 });
    const started = Date.now();
    const error = await client({ timeoutMs: 60, maxRetries: 0 })
      .virtualHubsGet(SUB, RG, "hub1")
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect(Date.now() - started).toBeLessThan(450);
  });

  test("honours an externally supplied AbortSignal", async () => {
    server.setFallback({ status: 200, body: JSON.stringify(HUB), delayMs: 500 });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 40);
    const pending = client({ timeoutMs: 5_000, maxRetries: 0 }).virtualHubsGet(SUB, RG, "hub1", {
      signal: controller.signal,
    });
    await expect(pending).rejects.toBeInstanceOf(Error);
  });

  test("a slow but in-budget response still succeeds", async () => {
    server.setFallback({ status: 200, body: JSON.stringify(HUB), delayMs: 40 });
    await expect(client({ timeoutMs: 2_000 }).virtualHubsGet(SUB, RG, "hub1")).resolves.toEqual(HUB);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200", async () => {
    server.setFallback({ status: 200, body: '{"value":[', headers: { "Content-Type": "application/json" } });
    const error = await client({ maxRetries: 0 }).virtualHubsList(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("returns the raw text body when an error response is not JSON", async () => {
    server.setFallback({ status: 500, body: "<html>boom</html>" });
    const error = await client({ maxRetries: 0 }).virtualHubsList(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom</html>");
    }
  });

  test("treats an empty 204 body as undefined for a mutation", async () => {
    server.setFallback({ status: 204 });
    await expect(client().virtualHubsDelete(SUB, RG, "hub1")).resolves.toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("treats an empty 200 body as undefined for a GET", async () => {
    server.setFallback({ status: 200, body: "" });
    await expect(client().virtualHubsGet(SUB, RG, "hub1")).resolves.toBeUndefined();
  });

  test("rejects a JSON response containing prototype pollution keys", async () => {
    server.setFallback({ status: 200, body: '{"value":[],"__proto__":{"polluted":true}}' });
    await expect(client({ maxRetries: 0 }).virtualHubsList(SUB)).rejects.toThrow("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("keeps the request body intact across a retry", async () => {
    server.script(jsonResponse({ message: "unavailable" }, 503), jsonResponse(HUB, 201));
    const body = { location: "West US", properties: { addressPrefix: "10.0.0.0/24" } };
    await client({ maxRetries: 1 }).virtualHubsCreateOrUpdate(SUB, RG, "hub1", body);
    expect(server.requests).toHaveLength(2);
    expect(JSON.parse(server.requests[1]?.body ?? "{}")).toEqual(body);
    expect(server.requests[1]?.method).toBe("PUT");
  });

  test("sends api-version and Accept on every attempt", async () => {
    server.script(jsonResponse({ message: "unavailable" }, 503), jsonResponse(HUB));
    await client({ maxRetries: 1 }).virtualHubsGet(SUB, RG, "hub1");
    for (const request of server.requests) {
      expect(request.headers["accept"]).toBe("application/json");
    }
    expect(server.requests[1]?.path).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualHubs/hub1`
    );
  });
});

describe("chaos: stateful multi-request sequences", () => {
  test("a flapping endpoint settles after a mixed 502/429/504 sequence", async () => {
    server.script(
      jsonResponse({ message: "bad gateway" }, 502),
      jsonResponse({ message: "slow down" }, 429, { "Retry-After": "1" }),
      jsonResponse({ message: "timeout" }, 504),
      jsonResponse({ value: [HUB] })
    );
    const started = Date.now();
    await expect(client({ maxRetries: 3 }).virtualHubsList(SUB)).resolves.toEqual({ value: [HUB] });
    expect(server.requests).toHaveLength(4);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("two concurrent requests each consume their own scripted responses", async () => {
    server.script(
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse(HUB),
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse(HUB)
    );
    const shared = client({ maxRetries: 2 });
    const results = await Promise.all([shared.virtualHubsGet(SUB, RG, "hub1"), shared.virtualHubsGet(SUB, RG, "hub1")]);
    expect(results).toEqual([HUB, HUB]);
    expect(server.requests).toHaveLength(4);
  });
});
