import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(36);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(36);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listVirtualNetworkGateways builds the scoped path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "vpngw" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listVirtualNetworkGateways(scope);
    expect(result.value?.[0]?.name).toBe("vpngw");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/virtualNetworkGateways"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the bearer token and JSON body for PUT operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "localgw" }, 201));
    const client = createClient({ fetch, bearerToken: "token-abc" });
    await client.createOrUpdateLocalNetworkGateway(
      { ...scope, localNetworkGatewayName: "localgw" },
      { location: "centralus", properties: { gatewayIpAddress: "1.2.3.4" } }
    );
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "centralus",
      properties: { gatewayIpAddress: "1.2.3.4" },
    });
  });

  test("passes peer query parameter for getAdvertisedRoutes", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ network: "10.0.0.0/16" }] }));
    const client = new OrchidClient({ fetch });
    const routes = await client.getAdvertisedRoutes({ ...scope, virtualNetworkGatewayName: "vpngw" }, "10.0.0.1");
    expect(routes.value?.[0]?.network).toBe("10.0.0.0/16");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/virtualNetworkGateways/vpngw/getAdvertisedRoutes")).toBe(true);
    expect(url.searchParams.get("peer")).toBe("10.0.0.1");
  });

  test("supports the scope query override for getBgpPeerStatus", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ neighbor: "10.0.0.1", state: "Connected" }] }));
    const client = new OrchidClient({ fetch });
    const status = await client.getBgpPeerStatus(
      { ...scope, virtualNetworkGatewayName: "vpngw" },
      { query: { peer: "10.0.0.1" } }
    );
    expect(status.value?.[0]?.state).toBe("Connected");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("peer")).toBe("10.0.0.1");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ saLifeTimeSeconds: 1, saDataSizeKilobytes: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getVpnClientIpsecParameters({ ...scope, virtualNetworkGatewayName: "vpngw" });
    expect(result.saLifeTimeSeconds).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getVirtualNetworkGateway({ ...scope, virtualNetworkGatewayName: "vpngw" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listLocalNetworkGateways(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.getVirtualNetworkGatewayConnection({ ...scope, virtualNetworkGatewayConnectionName: "conn" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.getLocalNetworkGateway({ ...scope, localNetworkGatewayName: "../secrets" })
    ).toThrow("Invalid path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listVirtualNetworkGateways(scope)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listVirtualNetworkGateways(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/virtualNetworkGateways")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(36);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(36);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_network_gateways_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vpngw", location: "centralus" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_get");
    if (!tool) {
      throw new Error("virtual_network_gateways_get tool missing");
    }
    const result = await tool.handler({ ...scope, virtualNetworkGatewayName: "vpngw" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"vpngw","location":"centralus"}');
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("local_network_gateways_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("local_network_gateways_get", {
      ...scope,
      localNetworkGatewayName: "localgw",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(36);
  });
});
