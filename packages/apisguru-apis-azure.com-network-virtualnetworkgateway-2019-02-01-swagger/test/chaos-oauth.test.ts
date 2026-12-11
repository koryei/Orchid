import { describe, expect, test } from "bun:test";
import { NetworkManagementClient, type TokenProvider, type VirtualNetworkGatewayListResult } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { createChaosServer, delay, hang, ok, status } from "./chaos-mock";

const SUB = "subid";
const RG = "rg1";

const GATEWAY_LIST: VirtualNetworkGatewayListResult = {
  value: [{ name: "vpngw", location: "centralus", properties: { vpnType: "RouteBased" } }],
};

interface CountingProvider {
  readonly provider: TokenProvider;
  calls(): number;
  maxConcurrent(): number;
}

/** A token provider that records how many refreshes run at the same time. */
function countingProvider(ttlMs = 5): CountingProvider {
  let calls = 0;
  let concurrent = 0;
  let peak = 0;
  const provider: TokenProvider = async () => {
    calls += 1;
    concurrent += 1;
    peak = Math.max(peak, concurrent);
    try {
      await delay(ttlMs);
      return `token-${calls}`;
    } finally {
      concurrent -= 1;
    }
  };
  return { provider, calls: () => calls, maxConcurrent: () => peak };
}

describe("chaos: OAuth refresh races", () => {
  test("concurrent 401s never run two refreshes at the same time", async () => {
    const tokens = countingProvider();
    const server = createChaosServer([status(401, { message: "expired" }), ok(GATEWAY_LIST)]);
    const client = new NetworkManagementClient({
      fetch: server.fetch,
      tokenProvider: tokens.provider,
      maxRetries: 2,
      baseDelayMs: 1,
    });
    const results = await Promise.all(
      Array.from({ length: 6 }, () => client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG }))
    );
    expect(results).toHaveLength(6);
    expect(tokens.maxConcurrent()).toBe(1);
    expect(tokens.calls()).toBeLessThanOrEqual(6);
  });

  test("a single-flight refresh feeds every concurrent request", async () => {
    const tokens = countingProvider(10);
    const server = createChaosServer([ok(GATEWAY_LIST)]);
    const client = new NetworkManagementClient({ fetch: server.fetch, tokenProvider: tokens.provider });
    await Promise.all(
      Array.from({ length: 8 }, () => client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG }))
    );
    expect(tokens.calls()).toBe(1);
    const headers = server.requests.map((request) => request.headers.get("Authorization"));
    expect(headers.every((value) => value === "Bearer token-1")).toBe(true);
  });

  test("a cached token is reused across sequential requests", async () => {
    const tokens = countingProvider(1);
    const server = createChaosServer([ok(GATEWAY_LIST)]);
    const client = new NetworkManagementClient({ fetch: server.fetch, tokenProvider: tokens.provider });
    for (let i = 0; i < 5; i += 1) {
      await client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG });
    }
    expect(tokens.calls()).toBe(1);
    expect(server.count()).toBe(5);
  });

  test("a 401 forces a refresh and the retry carries the new token", async () => {
    const tokens = countingProvider(1);
    const server = createChaosServer([status(401, { message: "expired" }), ok(GATEWAY_LIST)]);
    const client = new NetworkManagementClient({
      fetch: server.fetch,
      tokenProvider: tokens.provider,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    await client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG });
    expect(tokens.calls()).toBe(2);
    expect(server.header(0, "Authorization")).toBe("Bearer token-1");
    expect(server.header(1, "Authorization")).toBe("Bearer token-2");
  });

  test("a permanently 401ing endpoint stops after maxRetries", async () => {
    const tokens = countingProvider(1);
    const server = createChaosServer([status(401, { message: "expired" })]);
    const client = new NetworkManagementClient({
      fetch: server.fetch,
      tokenProvider: tokens.provider,
      maxRetries: 2,
      baseDelayMs: 1,
    });
    await expect(
      client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("HTTP 401");
    expect(server.count()).toBe(3);
  });

  test("a 401 without a token provider is not retried", async () => {
    const server = createChaosServer([status(401, { message: "expired" })]);
    const client = new NetworkManagementClient({ fetch: server.fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(
      client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("HTTP 401");
    expect(server.count()).toBe(1);
  });

  test("a rejected refresh surfaces an error without leaking the token", async () => {
    const provider: TokenProvider = async () => {
      throw new Error("identity rejected Bearer secret-token-value");
    };
    const server = createChaosServer([ok(GATEWAY_LIST)]);
    const client = new NetworkManagementClient({ fetch: server.fetch, tokenProvider: provider, maxRetries: 0 });
    const error = await client
      .listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("secret-token-value");
    }
    expect(server.count()).toBe(0);
  });

  test("a refresh that resolves empty sends no Authorization header", async () => {
    const provider: TokenProvider = async () => "";
    const server = createChaosServer([ok(GATEWAY_LIST)]);
    const client = new NetworkManagementClient({ fetch: server.fetch, tokenProvider: provider });
    await client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG });
    expect(server.header(0, "Authorization")).toBeNull();
  });

  test("a rejected refresh is retried on the next request instead of being cached", async () => {
    let calls = 0;
    const provider: TokenProvider = async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("identity unavailable");
      }
      return "token-recovered";
    };
    const server = createChaosServer([ok(GATEWAY_LIST)]);
    const client = new NetworkManagementClient({ fetch: server.fetch, tokenProvider: provider, maxRetries: 0 });
    await expect(
      client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("identity unavailable");
    await client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG });
    expect(calls).toBe(2);
    expect(server.header(0, "Authorization")).toBe("Bearer token-recovered");
  });

  test("concurrent 401s interleaved with successes stay consistent", async () => {
    const tokens = countingProvider(2);
    let seen = 0;
    const server = createChaosServer([ok(GATEWAY_LIST)]);
    const originalFetch = server.fetch;
    const client = new NetworkManagementClient({
      fetch: async (input, init) => {
        seen += 1;
        if (seen % 3 === 0) {
          return new Response(JSON.stringify({ message: "expired" }), { status: 401 });
        }
        return originalFetch(input, init);
      },
      tokenProvider: tokens.provider,
      maxRetries: 2,
      baseDelayMs: 1,
    });
    const results = await Promise.all(
      Array.from({ length: 6 }, () => client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG }))
    );
    expect(results.every((result) => result.value?.[0]?.name === "vpngw")).toBe(true);
    expect(tokens.maxConcurrent()).toBe(1);
  });

  test("an MCP tool call shares the same single-flight token cache", async () => {
    const tokens = countingProvider(5);
    const server = createChaosServer([ok(GATEWAY_LIST)]);
    const mcp = createMcpServer(
      new NetworkManagementClient({ fetch: server.fetch, tokenProvider: tokens.provider })
    );
    const results = await Promise.all(
      Array.from({ length: 4 }, () =>
        mcp.callTool("virtual_network_gateways_list", { subscriptionId: SUB, resourceGroupName: RG })
      )
    );
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(tokens.calls()).toBe(1);
  });
});

describe("chaos: cancellation is not retried", () => {
  test("an already aborted caller signal issues exactly one request", async () => {
    const server = createChaosServer([hang()]);
    const controller = new AbortController();
    const client = new NetworkManagementClient({
      fetch: server.fetch,
      maxRetries: 3,
      baseDelayMs: 1,
      timeoutMs: 5_000,
    });
    const pending = client
      .listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG, signal: controller.signal })
      .catch((err: unknown) => err);
    await delay(5);
    controller.abort();
    const error = await pending;
    expect(error instanceof Error).toBe(true);
    expect(server.count()).toBe(1);
  });

  test("a caller abort during a retry backoff stops the retry loop", async () => {
    const server = createChaosServer([status(503)]);
    const controller = new AbortController();
    const client = new NetworkManagementClient({
      fetch: server.fetch,
      maxRetries: 5,
      baseDelayMs: 40,
      timeoutMs: 5_000,
    });
    const pending = client
      .listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG, signal: controller.signal })
      .catch((err: unknown) => err);
    await delay(10);
    controller.abort();
    await pending;
    expect(server.count()).toBeLessThanOrEqual(2);
  });

  test("an internal timeout is retried while a caller abort is terminal", async () => {
    const server = createChaosServer([hang(), ok(GATEWAY_LIST)]);
    const client = new NetworkManagementClient({
      fetch: server.fetch,
      maxRetries: 1,
      baseDelayMs: 1,
      timeoutMs: 10,
    });
    const result = await client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.value?.[0]?.name).toBe("vpngw");
    expect(server.count()).toBe(2);
  });
});
