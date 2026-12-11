import { describe, expect, test } from "bun:test";
import {
  VirtualNetworkGatewayClient,
  createClient,
  type FetchLike,
  type TokenProvider,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const GW = "vpngw";

function authFetch(
  handler: (call: number, auth: string | null) => Response
): { fetch: FetchLike; auths: (string | null)[] } {
  const auths: (string | null)[] = [];
  const fetchImpl: FetchLike = async (_input, init) => {
    const auth = new Headers(init?.headers).get("Authorization");
    auths.push(auth);
    return handler(auths.length, auth);
  };
  return { fetch: fetchImpl, auths };
}

function ok(): Response {
  return new Response(JSON.stringify({ value: [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function delayedProvider(delayMs: number): { provider: TokenProvider; count: () => number } {
  let issued = 0;
  const provider: TokenProvider = async () => {
    issued += 1;
    const mine = issued;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    return `token-${mine}`;
  };
  return { provider, count: () => issued };
}

describe("oauth refresh race", () => {
  test("eight concurrent calls trigger exactly one refresh", async () => {
    const { provider, count } = delayedProvider(5);
    const { fetch, auths } = authFetch(() => ok());
    const client = new VirtualNetworkGatewayClient({ fetch, token: provider });
    await Promise.all([
      client.listVirtualNetworkGateways(SUB, RG),
      client.listLocalNetworkGateways(SUB, RG),
      client.listConnections(SUB, RG),
      client.listGatewayConnections(SUB, RG, GW),
      client.getVirtualNetworkGateway(SUB, RG, GW),
      client.getLearnedRoutes(SUB, RG, GW),
      client.listSupportedVpnDevices(SUB, RG, GW),
      client.getVpnClientIpsecParameters(SUB, RG, GW),
    ]);
    expect(count()).toBe(1);
    expect(auths).toHaveLength(8);
    expect(new Set(auths)).toEqual(new Set(["Bearer token-1"]));
  });

  test("concurrent callers never observe a half-written token", async () => {
    let resolveToken: (value: string) => void = () => undefined;
    const provider: TokenProvider = () =>
      new Promise<string>((resolve) => {
        resolveToken = resolve;
      });
    const { fetch, auths } = authFetch(() => ok());
    const client = new VirtualNetworkGatewayClient({ fetch, token: provider });
    const pending = Promise.all([
      client.listVirtualNetworkGateways(SUB, RG),
      client.listLocalNetworkGateways(SUB, RG),
    ]);
    await new Promise((resolve) => setTimeout(resolve, 1));
    resolveToken("complete-token");
    await pending;
    expect(auths).toEqual(["Bearer complete-token", "Bearer complete-token"]);
  });

  test("a rejected refresh is not cached and the next call retries cleanly", async () => {
    let attempts = 0;
    const provider: TokenProvider = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh exploded");
      }
      return "recovered";
    };
    const { fetch, auths } = authFetch(() => ok());
    const client = new VirtualNetworkGatewayClient({ fetch, token: provider, maxRetries: 0 });
    await expect(client.listVirtualNetworkGateways(SUB, RG)).rejects.toThrow("refresh exploded");
    const result = await client.listVirtualNetworkGateways(SUB, RG);
    expect(result.status).toBe(200);
    expect(auths).toEqual(["Bearer recovered"]);
    expect(attempts).toBe(2);
  });

  test("a 401 during a concurrent window refreshes once and keeps the new token", async () => {
    const { provider, count } = delayedProvider(1);
    const { fetch, auths } = authFetch((call) => (call === 1 ? new Response("{}", { status: 401 }) : ok()));
    const client = new VirtualNetworkGatewayClient({ fetch, token: provider, maxRetries: 2 });
    const result = await client.listVirtualNetworkGateways(SUB, RG);
    expect(result.status).toBe(200);
    expect(count()).toBe(2);
    expect(auths).toEqual(["Bearer token-1", "Bearer token-2"]);
    await client.listConnections(SUB, RG);
    expect(count()).toBe(2);
    expect(auths[2]).toBe("Bearer token-2");
  });

  test("repeated 401 responses refresh at most once per call", async () => {
    const { provider, count } = delayedProvider(1);
    const { fetch, auths } = authFetch(() => new Response("{}", { status: 401 }));
    const client = new VirtualNetworkGatewayClient({ fetch, token: provider, maxRetries: 3 });
    await expect(client.listVirtualNetworkGateways(SUB, RG)).rejects.toThrow("HTTP 401");
    expect(count()).toBe(2);
    expect(auths).toHaveLength(2);
  });

  test("invalidateToken during an in-flight refresh does not duplicate the refresh", async () => {
    const { provider, count } = delayedProvider(5);
    const { fetch } = authFetch(() => ok());
    const client = new VirtualNetworkGatewayClient({ fetch, token: provider });
    const first = client.listVirtualNetworkGateways(SUB, RG);
    client.invalidateToken();
    const second = client.listLocalNetworkGateways(SUB, RG);
    await Promise.all([first, second]);
    expect(count()).toBe(1);
  });

  test("sequential calls reuse the cached token", async () => {
    const { provider, count } = delayedProvider(0);
    const { fetch } = authFetch(() => ok());
    const client = createClient({ fetch, token: provider });
    await client.listVirtualNetworkGateways(SUB, RG);
    await client.listLocalNetworkGateways(SUB, RG);
    await client.listConnections(SUB, RG);
    expect(count()).toBe(1);
  });

  test("a synchronous provider resolves without awaiting", async () => {
    let issued = 0;
    const provider: TokenProvider = () => {
      issued += 1;
      return `sync-${issued}`;
    };
    const { fetch, auths } = authFetch(() => ok());
    const client = new VirtualNetworkGatewayClient({ fetch, token: provider });
    expect(await client.resolveToken()).toBe("sync-1");
    expect(await client.resolveToken()).toBe("sync-1");
    await client.listConnections(SUB, RG);
    expect(issued).toBe(1);
    expect(auths[0]).toBe("Bearer sync-1");
  });

  test("a static token string never invokes a provider", async () => {
    const { fetch, auths } = authFetch(() => ok());
    const client = new VirtualNetworkGatewayClient({ fetch, token: "static-token" });
    await client.listConnections(SUB, RG);
    expect(auths).toEqual(["Bearer static-token"]);
  });

  test("a client without a token sends no Authorization header", async () => {
    const { fetch, auths } = authFetch(() => ok());
    const client = new VirtualNetworkGatewayClient({ fetch });
    await client.listConnections(SUB, RG);
    expect(auths).toEqual([null]);
  });

  test("the MCP layer shares one refresh across parallel tool calls", async () => {
    const { provider, count } = delayedProvider(3);
    const { fetch } = authFetch(() => ok());
    const server = createMcpServer(new VirtualNetworkGatewayClient({ fetch, token: provider }));
    const input = { subscriptionId: SUB, resourceGroupName: RG };
    const results = await Promise.all([
      server.callTool("gateways_list", input),
      server.callTool("local_gateways_list", input),
      server.callTool("connections_list", input),
    ]);
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
    expect(count()).toBe(1);
  });

  test("a hostile CRLF token is rejected before any request is sent", async () => {
    const { fetch, auths } = authFetch(() => ok());
    const client = new VirtualNetworkGatewayClient({ fetch, token: "abc\r\nX-Evil: 1", maxRetries: 0 });
    await expect(client.listConnections(SUB, RG)).rejects.toThrow("Invalid CRLF");
    expect(auths).toHaveLength(0);
  });
});
