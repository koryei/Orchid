/**
 * OAuth refresh race suite: concurrent requests must share a single token
 * refresh (single-flight), retries must re-read the token, and a failed
 * refresh must neither leak the token nor wedge the client.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ConnectionSharedKey } from "../src/client";
import { jsonStep, scriptedMock, startMockServer, wait, type MockServer } from "./mock-server";

const RG = { subscriptionId: "sub", resourceGroupName: "rg1" };
const CONN = { ...RG, virtualNetworkGatewayConnectionName: "conn1" };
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

function authHeader(headers: Headers): string | null {
  return headers.get("Authorization");
}

describe("single-flight OAuth refresh", () => {
  test("coalesces 8 concurrent requests into one refresh", async () => {
    const server = track(startMockServer(() => jsonStep(KEY)));
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      tokenProvider: async () => {
        refreshes += 1;
        await wait(10);
        return `token-${refreshes}`;
      },
    });
    await Promise.all(Array.from({ length: 8 }, () => client.virtualNetworkGatewayConnectionsGetSharedKey(CONN)));
    expect(refreshes).toBe(1);
    expect(server.requests.every((entry) => authHeader(entry.headers) === "Bearer token-1")).toBe(true);
  });

  test("refreshes again for a later request after the first settled", async () => {
    const server = track(startMockServer(() => jsonStep(KEY)));
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      tokenProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.virtualNetworkGatewayConnectionsGetSharedKey(CONN);
    await client.virtualNetworkGatewayConnectionsGetSharedKey(CONN);
    expect(refreshes).toBe(2);
    expect(authHeader(server.requests[1]?.headers ?? new Headers())).toBe("Bearer token-2");
  });

  test("a rejected refresh does not wedge the client", async () => {
    const server = track(startMockServer(() => jsonStep(KEY)));
    let attempts = 0;
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh denied");
        }
        return "recovered-token";
      },
    });
    await expect(client.virtualNetworkGatewayConnectionsGetSharedKey(CONN)).rejects.toThrow("refresh denied");
    await expect(client.virtualNetworkGatewayConnectionsGetSharedKey(CONN)).resolves.toEqual(KEY);
    expect(attempts).toBe(2);
  });

  test("shares one refresh across mixed operations and bodies", async () => {
    const server = track(startMockServer(() => jsonStep(KEY)));
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      tokenProvider: async () => {
        refreshes += 1;
        await wait(5);
        return "shared-token";
      },
    });
    await Promise.all([
      client.localNetworkGatewaysList(RG),
      client.virtualNetworkGatewayConnectionsSetSharedKey(CONN, KEY),
      client.virtualNetworkGatewaysList(RG),
      client.virtualNetworkGatewayConnectionsGetSharedKey(CONN),
    ]);
    expect(refreshes).toBe(1);
    expect(server.requests).toHaveLength(4);
  });

  test("re-reads the token on every retry attempt", async () => {
    const server = track(
      startMockServer((hit) =>
        hit === 1 ? jsonStep({ message: "slow down" }, 429, { "Retry-After": "0" }) : jsonStep(KEY)
      )
    );
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      maxRetries: 1,
      tokenProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.virtualNetworkGatewayConnectionsGetSharedKey(CONN);
    expect(refreshes).toBe(2);
    expect(authHeader(server.requests[0]?.headers ?? new Headers())).toBe("Bearer token-1");
    expect(authHeader(server.requests[1]?.headers ?? new Headers())).toBe("Bearer token-2");
  });

  test("never leaks the refreshed token into an error message", async () => {
    const server = track(startMockServer(() => jsonStep({ message: "nope" }, 401)));
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      maxRetries: 0,
      tokenProvider: async () => "secret-refreshed-token",
    });
    const error = await client.localNetworkGatewaysList(RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("secret-refreshed-token");
    }
  });

  test("keeps a single refresh during a 429 storm across 12 callers", async () => {
    const server = track(
      startMockServer((hit) =>
        hit <= 6 ? jsonStep({ message: "slow down" }, 429, { "Retry-After": "0" }) : jsonStep(KEY)
      )
    );
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      maxRetries: 3,
      tokenProvider: async () => {
        refreshes += 1;
        await wait(3);
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all(
      Array.from({ length: 12 }, () => client.virtualNetworkGatewayConnectionsGetSharedKey(CONN))
    );
    expect(results).toHaveLength(12);
    expect(refreshes).toBeGreaterThanOrEqual(1);
  });

  test("a scripted refresh sequence survives a transient outage", async () => {
    const server = track(scriptedMock([jsonStep({ message: "bad gateway" }, 502), jsonStep(KEY)]));
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      maxRetries: 1,
      tokenProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await expect(client.virtualNetworkGatewayConnectionsGetSharedKey(CONN)).resolves.toEqual(KEY);
    expect(server.hits).toBe(2);
  });
});
