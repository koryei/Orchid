import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const subscriptionId = "sub-1";
const resourceGroupName = "rg";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(22);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("lists connections with api-version and subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "c1" }], nextLink: "next" }));
    const client = new OrchidClient({ fetch, subscriptionId });
    const result = await client.listConnections({ resourceGroupName });
    expect(result.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.Network/connections`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("gets a connection and forwards the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "c1", properties: { connectionType: "IPsec" } }));
    const client = createClient({ fetch, subscriptionId, token: "secret-token" });
    const connection = await client.getConnection({ resourceGroupName, virtualNetworkGatewayConnectionName: "conn" });
    expect(connection.properties?.connectionType).toBe("IPsec");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/connections/conn")).toBe(true);
  });

  test("creates a connection with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "c1" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId });
    await client.createOrUpdateConnection(
      { resourceGroupName, virtualNetworkGatewayConnectionName: "conn" },
      { location: "eastus", properties: { connectionType: "Vnet2Vnet" } }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus",
      properties: { connectionType: "Vnet2Vnet" },
    });
  });

  test("sets the shared key and deletes a local network gateway", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: "abc" }) : new Response("", { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId });
    const key = await client.setConnectionSharedKey(
      { resourceGroupName, virtualNetworkGatewayConnectionName: "conn" },
      { value: "abc" }
    );
    expect(key.value).toBe("abc");
    await expect(
      client.deleteLocalNetworkGateway({ resourceGroupName, localNetworkGatewayName: "lng" })
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("passes peer and gatewayVip query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId });
    await client.getAdvertisedRoutes({ resourceGroupName, virtualNetworkGatewayName: "gw" }, { peer: "10.0.0.1" });
    await client.getBgpPeerStatus({ resourceGroupName, virtualNetworkGatewayName: "gw" }, { peer: "10.0.0.2" });
    await client.resetVirtualNetworkGateway(
      { resourceGroupName, virtualNetworkGatewayName: "gw" },
      { gatewayVip: "1.2.3.4" }
    );
    const urls = calls.map((call) => new URL(call.url));
    expect(urls[0]?.searchParams.get("peer")).toBe("10.0.0.1");
    expect(urls[1]?.searchParams.get("peer")).toBe("10.0.0.2");
    expect(urls[2]?.searchParams.get("gatewayVip")).toBe("1.2.3.4");
    expect(urls[0]?.pathname.endsWith("/getAdvertisedRoutes")).toBe(true);
    expect(urls[2]?.pathname.endsWith("/reset")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listVirtualNetworkGateways({ resourceGroupName })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listLocalNetworkGateways({ resourceGroupName }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId, maxRetries: 3 });
    await expect(
      client.getVirtualNetworkGateway({ resourceGroupName, virtualNetworkGatewayName: "gw" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client2 = new OrchidClient({ fetch: broken.fetch, subscriptionId, maxRetries: 0 });
    await expect(client2.listVirtualNetworkGateways({ resourceGroupName })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal and rejects missing path parameters", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId, maxRetries: 0 });
    await expect(
      client.listVirtualNetworkGateways({ resourceGroupName }, { signal: controller.signal })
    ).rejects.toThrow("aborted");

    const noSub = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, maxRetries: 0 });
    await expect(noSub.listVirtualNetworkGateways({ resourceGroupName })).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );
  });

  test("rejects unsupported protocols and encodes path parameters", () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/connections")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ baseUrl: "https://example.test/" });
    const encoded = httpsClient.buildUrl("/subscriptions/a%2F..%2Fb/resourceGroups/rg", {
      "api-version": "2017-06-01",
    });
    expect(encoded.searchParams.get("api-version")).toBe("2017-06-01");
    expect(encoded.toString()).toBe(
      "https://example.test/subscriptions/a%2F..%2Fb/resourceGroups/rg?api-version=2017-06-01"
    );
    expect(httpsClient.buildUrl("/connections").toString()).toBe("https://example.test/connections");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      subscriptionId,
      headers: { "X-Evil": "a\r\nInjected: 1" },
    });
    await expect(client.listConnections({ resourceGroupName })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ id: "gw1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_list");
    if (!tool) {
      throw new Error("virtual_network_gateways_list tool missing");
    }
    const result = await tool.handler({ resourceGroupName });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"id\":\"gw1\"}]}");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId }));
    const invalid = await server.callTool("virtual_network_gateways_get", { resourceGroupName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_network_gateways_get", {
      resourceGroupName,
      virtualNetworkGatewayName: "gw",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
