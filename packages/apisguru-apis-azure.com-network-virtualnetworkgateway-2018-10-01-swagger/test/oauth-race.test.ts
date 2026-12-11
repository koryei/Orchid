import { afterAll, describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type VirtualNetworkGateway } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { delay, json, serveMock, stopAllMocks } from "./mock-server";

afterAll(stopAllMocks);

const SUB_ID = "subid";
const RG = "rg1";
const GW = "vpngw";
const GW_PARAMS = { resourceGroupName: RG, virtualNetworkGatewayName: GW };
const GATEWAY: VirtualNetworkGateway = { name: GW, location: "centralus", properties: { gatewayType: "Vpn" } };

interface Provider {
  readonly token: () => string | Promise<string>;
  readonly calls: () => number;
}

/** Token provider that records how often it was invoked. */
function provider(work: (index: number) => string | Promise<string>, latencyMs = 5): Provider {
  let count = 0;
  return {
    token: async () => {
      count += 1;
      await delay(latencyMs);
      return work(count);
    },
    calls: () => count,
  };
}

describe("chaos: OAuth refresh races", () => {
  test("concurrent requests collapse into a single refresh", async () => {
    const server = serveMock(() => json(GATEWAY));
    const tokens = provider((index) => `token-${index}`);
    const client = createClient({
      fetch: server.fetch,
      baseUrl: server.origin,
      subscriptionId: SUB_ID,
      accessToken: tokens.token,
    });
    await Promise.all(Array.from({ length: 12 }, () => client.getVirtualNetworkGateway(GW_PARAMS)));
    expect(tokens.calls()).toBe(1);
    expect(new Set(server.seen.map((entry) => entry.authorization))).toEqual(new Set(["Bearer token-1"]));
  });

  test("a refresh started after invalidation does not reuse the stale token", async () => {
    const server = serveMock(() => json(GATEWAY));
    const tokens = provider((index) => `token-${index}`);
    const client = createClient({
      fetch: server.fetch,
      baseUrl: server.origin,
      subscriptionId: SUB_ID,
      accessToken: tokens.token,
    });
    await client.getVirtualNetworkGateway(GW_PARAMS);
    client.invalidateToken();
    await client.getVirtualNetworkGateway(GW_PARAMS);
    expect(tokens.calls()).toBe(2);
    expect(server.seen[1]?.authorization).toBe("Bearer token-2");
  });

  test("invalidateToken during an in-flight refresh discards its result", async () => {
    const server = serveMock(() => json(GATEWAY));
    const tokens = provider((index) => `token-${index}`, 20);
    const client = createClient({
      fetch: server.fetch,
      baseUrl: server.origin,
      subscriptionId: SUB_ID,
      accessToken: tokens.token,
    });
    const first = client.getVirtualNetworkGateway(GW_PARAMS);
    await delay(5);
    client.invalidateToken();
    await first;
    await client.getVirtualNetworkGateway(GW_PARAMS);
    expect(tokens.calls()).toBe(2);
    expect(server.seen[1]?.authorization).toBe("Bearer token-2");
  });

  test("a rejected refresh is propagated to every waiter and can be retried", async () => {
    const server = serveMock(() => json(GATEWAY));
    let count = 0;
    const client = new OrchidClient({
      fetch: server.fetch,
      baseUrl: server.origin,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        count += 1;
        await delay(5);
        if (count === 1) {
          throw new Error("refresh failed");
        }
        return "token-ok";
      },
    });
    const results = await Promise.all(
      Array.from({ length: 4 }, () => client.getVirtualNetworkGateway(GW_PARAMS).catch((err: unknown) => err))
    );
    expect(results.every((entry) => entry instanceof Error)).toBe(true);
    expect(server.seen).toHaveLength(0);
    await expect(client.getVirtualNetworkGateway(GW_PARAMS)).resolves.toEqual(GATEWAY);
    expect(server.seen[0]?.authorization).toBe("Bearer token-ok");
  });

  test("an empty refresh result sends no Authorization header", async () => {
    const server = serveMock(() => json(GATEWAY));
    const client = createClient({
      fetch: server.fetch,
      baseUrl: server.origin,
      subscriptionId: SUB_ID,
      accessToken: async () => "",
    });
    await client.getVirtualNetworkGateway(GW_PARAMS);
    expect(server.seen[0]?.authorization).toBeNull();
  });

  test("a static token string is used verbatim without a refresh", async () => {
    const server = serveMock(() => json(GATEWAY));
    const client = createClient({
      fetch: server.fetch,
      baseUrl: server.origin,
      subscriptionId: SUB_ID,
      accessToken: "static-token",
    });
    await client.getVirtualNetworkGateway(GW_PARAMS);
    await client.getVirtualNetworkGateway(GW_PARAMS);
    expect(server.seen.map((entry) => entry.authorization)).toEqual(["Bearer static-token", "Bearer static-token"]);
  });

  test("a token containing CRLF is rejected before any request is sent", async () => {
    const server = serveMock(() => json(GATEWAY));
    const client = createClient({
      fetch: server.fetch,
      baseUrl: server.origin,
      subscriptionId: SUB_ID,
      accessToken: async () => "abc\r\nX: y",
    });
    await expect(client.getVirtualNetworkGateway(GW_PARAMS)).rejects.toThrow("Bad token");
    expect(server.seen).toHaveLength(0);
  });

  test("a retried request reuses the cached token instead of refreshing again", async () => {
    const server = serveMock((_req, index) =>
      index === 1 ? json({ error: { code: "Unavailable" } }, 503) : json(GATEWAY)
    );
    const tokens = provider((index) => `token-${index}`);
    const client = createClient({
      fetch: server.fetch,
      baseUrl: server.origin,
      subscriptionId: SUB_ID,
      accessToken: tokens.token,
      maxRetries: 2,
      baseDelayMs: 1,
    });
    await client.getVirtualNetworkGateway(GW_PARAMS);
    await client.getVirtualNetworkGateway(GW_PARAMS);
    expect(tokens.calls()).toBe(1);
    expect(server.seen).toHaveLength(3);
  });

  test("concurrent MCP tool calls share one refresh", async () => {
    const server = serveMock(() => json(GATEWAY));
    const tokens = provider((index) => `token-${index}`);
    const mcp = createMcpServer(
      createClient({ fetch: server.fetch, baseUrl: server.origin, subscriptionId: SUB_ID, accessToken: tokens.token })
    );
    const input = { subscriptionId: SUB_ID, resourceGroupName: RG, virtualNetworkGatewayName: GW };
    const results = await Promise.all(
      Array.from({ length: 6 }, () => mcp.callTool("virtual_network_gateways_get", input))
    );
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
    expect(tokens.calls()).toBe(1);
    expect(new Set(server.seen.map((entry) => entry.authorization))).toEqual(new Set(["Bearer token-1"]));
  });
});
