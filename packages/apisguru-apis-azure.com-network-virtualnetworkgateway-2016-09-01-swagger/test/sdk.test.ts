import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, TOOL_INPUT_SCHEMA, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain(`GET ${GATEWAYS}`);
    expect(keys).toContain(`PUT ${GATEWAYS}/{virtualNetworkGatewayName}`);
    expect(keys).toContain(`POST ${GATEWAYS}/{virtualNetworkGatewayName}/getAdvertisedRoutes`);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("fills path parameters, defaults api-version and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "gw-1" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", accessToken: "token-1" });
    const result = await client.call("GET", GATEWAYS, { resourceGroupName: "rg-prod" });
    expect(result).toEqual({ value: [{ name: "gw-1" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-prod/providers/Microsoft.Network/virtualNetworkGateways"
    );
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("percent-encodes path segments and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, subscriptionId: "sub/2", apiVersion: "2016-09-01" });
    await client.call(
      "POST",
      `${GATEWAYS}/{virtualNetworkGatewayName}/getBgpPeerStatus`,
      { resourceGroupName: "rg 1", virtualNetworkGatewayName: "a/../b" },
      { query: { peer: "10.0.0.1" } }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%2F2/resourceGroups/rg%201/providers/Microsoft.Network/virtualNetworkGateways/a%2F..%2Fb/getBgpPeerStatus"
    );
    expect(url.searchParams.get("peer")).toBe("10.0.0.1");
    expect(calls[0]?.method).toBe("POST");
  });

  test("serializes JSON bodies for PUT operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "gw-1" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const payload = { location: "westeurope", properties: { gatewayType: "Vpn", vpnType: "RouteBased" } };
    const result = await client.call(
      "PUT",
      `${GATEWAYS}/{virtualNetworkGatewayName}`,
      { resourceGroupName: "rg", virtualNetworkGatewayName: "gw-1" },
      { body: payload }
    );
    expect(result).toEqual({ name: "gw-1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("GET", GATEWAYS, { resourceGroupName: "rg" })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .call("GET", GATEWAYS, { resourceGroupName: "rg" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects missing path parameters and cross-origin base URLs", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("GET", GATEWAYS, {})).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.call("GET", GATEWAYS, { resourceGroupName: "rg" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(20);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(20);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ surprise: true }).success).toBe(false);
    }
  });

  test("tool names are unique and derived from operationIds", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(20);
    expect(names).toContain("virtual_network_gateways_list");
    expect(names).toContain("virtual_network_gateway_connections_reset_shared_key");
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "gw-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_list");
    if (!tool) {
      throw new Error("virtual_network_gateways_list tool missing");
    }
    const result = await tool.handler({ pathParams: { resourceGroupName: "rg" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "gw-1" }] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/resourceGroups/rg/");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 }));
    const invalid = await server.callTool("virtual_network_gateways_list", { pathParams: 7 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_network_gateways_list", {
      pathParams: { resourceGroupName: "rg" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
    expect(TOOL_INPUT_SCHEMA.safeParse({ query: { peer: "10.0.0.1" } }).success).toBe(true);
  });
});
