/**
 * Stateful chaos mock HTTP suite.
 *
 * A real Bun server mutates its behaviour per request: 429 with Retry-After,
 * 502/503/504 outages, hanging responses for AbortController timeouts,
 * malformed JSON, empty 204 bodies and network faults.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions, type ConnectionSharedKey } from "../src/client";
import { jsonStep, scriptedMock, startMockServer, textStep, wait, type MockServer } from "./mock-server";

const RG = { subscriptionId: "sub", resourceGroupName: "rg1" };
const CONN = { ...RG, virtualNetworkGatewayConnectionName: "conn1" };
const GW = { ...RG, virtualNetworkGatewayName: "vpngw1" };
const KEY: ConnectionSharedKey = { value: "temp1234" };

const servers: MockServer[] = [];

function track(server: MockServer): MockServer {
  servers.push(server);
  return server;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function clientFor(server: MockServer, overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: server.baseUrl,
    baseDelayMs: 5,
    maxRetries: 2,
    ...overrides,
  });
}

describe("rate limiting (429)", () => {
  test("retries after Retry-After delta-seconds and then succeeds", async () => {
    const server = track(
      scriptedMock([jsonStep({ message: "slow down" }, 429, { "Retry-After": "0" }), jsonStep(KEY)])
    );
    const client = clientFor(server);
    await expect(client.virtualNetworkGatewayConnectionsGetSharedKey(CONN)).resolves.toEqual(KEY);
    expect(server.hits).toBe(2);
    expect(server.requests[1]?.url).toContain("api-version=2017-11-01");
  });

  test("honours a Retry-After header in seconds", async () => {
    const server = track(scriptedMock([jsonStep({}, 429, { "Retry-After": "1" }), jsonStep(KEY)]));
    const client = clientFor(server);
    const start = performance.now();
    await client.virtualNetworkGatewayConnectionsGetSharedKey(CONN);
    expect(performance.now() - start).toBeGreaterThanOrEqual(900);
    expect(server.hits).toBe(2);
  });

  test("honours an HTTP-date Retry-After header", async () => {
    const when = new Date(Date.now() + 2000).toUTCString();
    const server = track(scriptedMock([jsonStep({}, 429, { "Retry-After": when }), jsonStep(KEY)]));
    const client = clientFor(server);
    const start = performance.now();
    await client.virtualNetworkGatewayConnectionsGetSharedKey(CONN);
    expect(performance.now() - start).toBeGreaterThanOrEqual(900);
  });

  test("falls back to exponential backoff when Retry-After is absent", async () => {
    const server = track(scriptedMock([jsonStep({}, 429), jsonStep(KEY)]));
    const client = clientFor(server, { baseDelayMs: 60 });
    const start = performance.now();
    await client.virtualNetworkGatewayConnectionsGetSharedKey(CONN);
    expect(performance.now() - start).toBeGreaterThanOrEqual(40);
  });

  test("ignores a malformed Retry-After value", async () => {
    const server = track(scriptedMock([jsonStep({}, 429, { "Retry-After": "soon-ish" }), jsonStep(KEY)]));
    const client = clientFor(server);
    await expect(client.virtualNetworkGatewayConnectionsGetSharedKey(CONN)).resolves.toEqual(KEY);
    expect(server.hits).toBe(2);
  });

  test("surfaces a 429 ApiError once retries are exhausted", async () => {
    const server = track(startMockServer(() => jsonStep({ code: 429 }, 429, { "Retry-After": "0" })));
    const client = clientFor(server, { maxRetries: 1 });
    const error = await client.virtualNetworkGatewayConnectionsGetSharedKey(CONN).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: 429 });
    }
    expect(server.hits).toBe(2);
  });
});

describe("transient outages (502/503/504)", () => {
  test("recovers from a 502 then 503 sequence", async () => {
    const server = track(
      scriptedMock([jsonStep({ message: "bad gateway" }, 502), jsonStep({ message: "unavailable" }, 503), jsonStep(KEY)])
    );
    const client = clientFor(server);
    await expect(client.virtualNetworkGatewayConnectionsGetSharedKey(CONN)).resolves.toEqual(KEY);
    expect(server.hits).toBe(3);
  });

  test("retries 504 gateway timeouts", async () => {
    const server = track(scriptedMock([jsonStep({ message: "timeout" }, 504), jsonStep(KEY)]));
    const client = clientFor(server);
    await expect(client.virtualNetworkGatewayConnectionsGetSharedKey(CONN)).resolves.toEqual(KEY);
    expect(server.hits).toBe(2);
  });

  test("does not retry a 500 internal error", async () => {
    const server = track(startMockServer(() => jsonStep({ message: "boom" }, 500)));
    const client = clientFor(server, { maxRetries: 3 });
    const error = await client.localNetworkGatewaysList(RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(server.hits).toBe(1);
  });

  test("retries a transport-level network failure", async () => {
    let calls = 0;
    const client = new OrchidClient({
      baseUrl: "http://127.0.0.1:1",
      baseDelayMs: 1,
      maxRetries: 1,
      fetch: async () => {
        calls += 1;
        if (calls === 1) {
          throw new Error("connection reset");
        }
        return new Response(JSON.stringify(KEY), { status: 200 });
      },
    });
    await expect(client.virtualNetworkGatewayConnectionsGetSharedKey(CONN)).resolves.toEqual(KEY);
    expect(calls).toBe(2);
  });

  test("rethrows the transport error once retries are exhausted", async () => {
    const client = new OrchidClient({
      baseUrl: "http://127.0.0.1:1",
      baseDelayMs: 1,
      maxRetries: 1,
      fetch: async () => {
        throw new Error("connection reset");
      },
    });
    await expect(client.localNetworkGatewaysList(RG)).rejects.toThrow("connection reset");
  });
});

describe("timeouts and aborts", () => {
  test("aborts a hanging request through AbortController", async () => {
    const server = track(startMockServer(() => ({ body: '"late"', delayMs: 400 })));
    const client = clientFor(server, { timeoutMs: 30, maxRetries: 0 });
    await expect(client.localNetworkGatewaysList(RG)).rejects.toThrow("timed out");
  });

  test("retries after a timeout and then succeeds", async () => {
    const server = track(
      startMockServer((hit) => (hit === 1 ? { body: '"late"', delayMs: 400 } : jsonStep(KEY)))
    );
    const client = clientFor(server, { timeoutMs: 40, maxRetries: 1 });
    await expect(client.virtualNetworkGatewayConnectionsGetSharedKey(CONN)).resolves.toEqual(KEY);
    expect(server.hits).toBe(2);
  });

  test("propagates a caller abort during the request", async () => {
    const server = track(startMockServer(() => ({ body: '"late"', delayMs: 400 })));
    const client = clientFor(server, { timeoutMs: 5000, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.localNetworkGatewaysList(RG, { signal: controller.signal });
    await wait(30);
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });

  test("stops retrying immediately when the caller aborts during backoff", async () => {
    const server = track(startMockServer(() => jsonStep({}, 429, { "Retry-After": "1" })));
    const client = clientFor(server, { maxRetries: 3 });
    const controller = new AbortController();
    const pending = client.localNetworkGatewaysList(RG, { signal: controller.signal });
    await wait(50);
    controller.abort();
    await expect(pending).rejects.toThrow("Request aborted by caller");
    expect(server.hits).toBe(1);
  });
});

describe("malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const server = track(startMockServer(() => textStep("{not-json", 200, { "Content-Type": "application/json" })));
    const client = clientFor(server, { maxRetries: 0 });
    await expect(client.localNetworkGatewaysList(RG)).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw text of a malformed error body", async () => {
    const server = track(startMockServer(() => textStep("<html>bad gateway</html>", 400)));
    const client = clientFor(server);
    const error = await client.localNetworkGatewaysList(RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(String(error.body)).toContain("bad gateway");
    }
  });

  test("tolerates an empty 204 on DELETE", async () => {
    const server = track(startMockServer(() => ({ status: 204 })));
    const client = clientFor(server);
    await expect(client.virtualNetworkGatewaysDelete(GW)).resolves.toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("tolerates an empty 200 body", async () => {
    const server = track(startMockServer(() => ({ status: 200 })));
    const client = clientFor(server);
    await expect(client.localNetworkGatewaysList(RG)).resolves.toBeUndefined();
  });

  test("tolerates an empty 202 for an async operation", async () => {
    const server = track(startMockServer(() => ({ status: 202 })));
    const client = clientFor(server);
    await expect(client.virtualNetworkGatewayConnectionsDelete(CONN)).resolves.toBeUndefined();
  });
});

describe("stateful concurrency", () => {
  test("keeps 20 concurrent calls consistent through 429 jitter", async () => {
    const server = track(
      startMockServer((hit) =>
        hit % 3 === 0 ? jsonStep({ message: "slow down" }, 429, { "Retry-After": "0" }) : jsonStep(KEY)
      )
    );
    const client = clientFor(server, { maxRetries: 3 });
    const results = await Promise.all(
      Array.from({ length: 20 }, () => client.virtualNetworkGatewayConnectionsGetSharedKey(CONN))
    );
    expect(results).toHaveLength(20);
    expect(results.every((entry) => entry.value === KEY.value)).toBe(true);
  });

  test("sends no Authorization header for an empty token", async () => {
    const server = track(startMockServer(() => jsonStep(KEY)));
    const client = clientFor(server, { accessToken: "" });
    await client.virtualNetworkGatewayConnectionsGetSharedKey(CONN);
    expect(server.requests[0]?.headers.get("Authorization")).toBeNull();
  });

  test("forwards a per-call api-version override", async () => {
    const server = track(startMockServer(() => jsonStep(KEY)));
    const client = clientFor(server);
    await client.virtualNetworkGatewayConnectionsGetSharedKey({ ...CONN, apiVersion: "2020-01-01" });
    expect(new URL(server.requests[0]?.url ?? "http://x").searchParams.get("api-version")).toBe("2020-01-01");
  });
});
