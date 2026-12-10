import { describe, expect, it } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  NetworkClient,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  scopeSchema,
  virtualNetworkGatewaySchema,
} from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const BASE = "https://management.example.test";
const NET = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

describe("SDK_ENDPOINTS parity", () => {
  it("declares all 31 OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain(`GET ${NET}/connections`);
    expect(keys).toContain(`POST ${NET}/virtualNetworkGateways/{virtualNetworkGatewayName}/reset`);
    expect(keys).toContain(
      `POST ${NET}/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript`,
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("NetworkClient", () => {
  it("lists connections with api-version and returns the page", async () => {
    const page = {
      value: [{ id: "/subscriptions/s/resourceGroups/rg1/providers/Microsoft.Network/connections/c1" }],
    };
    const { fetch, calls } = mockFetch(() => jsonResponse(page));
    const client = createClient({ baseUrl: BASE, token: "azure-token", fetch });

    const result = await client.listConnections({ subscriptionId: "sub-1", resourceGroupName: "rg1" });

    expect(result.value?.[0]?.id).toContain("/connections/c1");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(
      `${BASE}/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/connections?api-version=2018-11-01`,
    );
    expect(call?.headers.get("Authorization")).toBe("Bearer azure-token");
  });

  it("gets a named gateway and falls back to the client subscription id", async () => {
    const gateway = { name: "vpngw", properties: { vpnType: "RouteBased", gatewayType: "Vpn" } };
    const { fetch, calls } = mockFetch(() => jsonResponse(gateway));
    const client = new NetworkClient({ baseUrl: BASE, subscriptionId: "sub-9", fetch });

    const result = await client.getVirtualNetworkGateway({ resourceGroupName: "rg1", name: "vpngw" });

    expect(result.name).toBe("vpngw");
    expect(calls[0]?.url).toBe(
      `${BASE}/subscriptions/sub-9/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkGateways/vpngw?api-version=2018-11-01`,
    );
  });

  it("puts a connection body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "conn1", properties: {} }));
    const client = createClient({ baseUrl: BASE, subscriptionId: "sub-1", fetch });

    await client.createOrUpdateConnection(
      { resourceGroupName: "rg1", name: "conn1" },
      {
        location: "centralus",
        properties: {
          connectionType: "IPsec",
          virtualNetworkGateway1: { id: "/gw1", properties: {} },
        },
      },
    );

    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.location).toBe("centralus");
    expect(sent.properties.connectionType).toBe("IPsec");
  });

  it("passes the peer query parameter for advertised routes", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = createClient({ baseUrl: BASE, subscriptionId: "sub-1", fetch });

    const routes = await client.getAdvertisedRoutes(
      { resourceGroupName: "rg1", name: "vpngw" },
      { peer: "10.0.0.1" },
    );

    expect(routes.value).toEqual([]);
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("peer")).toBe("10.0.0.1");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
  });

  it("retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ error: { code: "Unavailable", message: "unavailable" } }), {
            status: 503,
          })
        : jsonResponse({ value: [] }),
    );
    const client = createClient({ baseUrl: BASE, subscriptionId: "sub-1", fetch, baseDelayMs: 1 });

    const result = await client.listLocalNetworkGateways({ resourceGroupName: "rg1" });

    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ value: "AzureAbc123" }),
    );
    const client = createClient({ baseUrl: BASE, subscriptionId: "sub-1", fetch, baseDelayMs: 1 });

    const key = await client.getConnectionSharedKey({ resourceGroupName: "rg1", name: "conn1" });

    expect(key.value).toBe("AzureAbc123");
    expect(calls).toHaveLength(2);
  });

  it("surfaces the Azure error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ error: { code: "NotFound", message: "resource group not found" } }), {
        status: 404,
      }),
    );
    const client = createClient({ baseUrl: BASE, subscriptionId: "sub-1", fetch, baseDelayMs: 1 });

    const error = await client
      .getLocalNetworkGateway({ resourceGroupName: "rg1", name: "lgw" })
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).message).toBe("resource group not found");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = createClient({
      baseUrl: BASE,
      subscriptionId: "sub-1",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client
      .supportedVpnDevices({ resourceGroupName: "rg1", name: "vpngw" })
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs", async () => {
    const badBase = createClient({ baseUrl: "ftp://management.example.test", subscriptionId: "sub-1" });
    const error = await badBase.listConnections({ resourceGroupName: "rg1" }).catch((err: unknown) => err);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("rejects unsafe path parameters", async () => {
    const client = createClient({ baseUrl: BASE, subscriptionId: "sub-1" });
    const error = await client
      .getLocalNetworkGateway({ resourceGroupName: "rg1", name: "../secrets" })
      .catch((err: unknown) => err);
    expect((error as Error).message).toContain("Unsafe path parameter");
  });

  it("rejects a missing subscription id", async () => {
    const client = createClient({ baseUrl: BASE });
    const error = await client.listConnections({ resourceGroupName: "rg1" }).catch((err: unknown) => err);
    expect((error as Error).message).toContain("Missing required path parameter: subscriptionId");
  });

  it("rejects CRLF header injection", async () => {
    const client = createClient({ baseUrl: BASE, subscriptionId: "sub-1", headers: { "X-Trace": "a\r\nb" } });
    const error = await client.listVirtualNetworkGateways({ resourceGroupName: "rg1" }).catch((err: unknown) => err);
    expect((error as Error).message).toContain("CRLF");
  });

  it("reports malformed JSON from a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = createClient({ baseUrl: BASE, subscriptionId: "sub-1", fetch });

    const error = await client.listConnections({ resourceGroupName: "rg1" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toContain("Malformed JSON response");
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(mcpKeys.sort()).toEqual([...sdkKeys].sort());
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = createClient({ baseUrl: BASE, subscriptionId: "sub-1", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("virtual_network_gateways_list_connections", {
      resourceGroupName: "rg1",
      virtualNetworkGatewayName: "vpngw",
    });

    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      `${BASE}/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkGateways/vpngw/connections?api-version=2018-11-01`,
    );
  });

  it("forwards path names and bodies from tool arguments", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: "AzureAbc123" }));
    const client = createClient({ baseUrl: BASE, subscriptionId: "sub-1", fetch });

    const result = await callTool(client, "virtual_network_gateway_connections_set_shared_key", {
      resourceGroupName: "rg1",
      virtualNetworkGatewayConnectionName: "conn1",
      body: { value: "AzureAbc123" },
    });

    expect(result).toEqual({ value: "AzureAbc123" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe(
      `${BASE}/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/connections/conn1/sharedkey?api-version=2018-11-01`,
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ value: "AzureAbc123" });
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, subscriptionId: "sub-1", fetch });

    const error = await callTool(client, "virtual_network_gateway_connections_reset_shared_key", {
      resourceGroupName: "rg1",
      virtualNetworkGatewayConnectionName: "conn1",
      body: { keyLength: 500 },
    }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: BASE, subscriptionId: "sub-1" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });

  it("validates the scope and gateway body schemas", () => {
    expect(scopeSchema.safeParse({ resourceGroupName: "rg1" }).success).toBe(true);
    expect(scopeSchema.safeParse({ resourceGroupName: "" }).success).toBe(false);
    expect(scopeSchema.safeParse({ resourceGroupName: "rg1", extra: 1 }).success).toBe(false);
    expect(virtualNetworkGatewaySchema.safeParse({ properties: {} }).success).toBe(true);
    expect(virtualNetworkGatewaySchema.safeParse({ properties: { vpnType: "Nope" } }).success).toBe(false);
  });
});
