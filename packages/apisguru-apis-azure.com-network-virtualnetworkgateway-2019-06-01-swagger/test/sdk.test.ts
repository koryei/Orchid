import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AzureClient,
  DEFAULT_API_VERSION,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolName } from "../src/mcp";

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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const GATEWAY = "vpngw";
const CONNECTION = "connS2S";
const GATEWAY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}";

describe("SDK endpoint manifest", () => {
  test("covers all 32 OpenAPI operations with unique operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(32);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(32);
    expect(SDK_ENDPOINTS.some((endpoint) => endpoint.operationId === "VirtualNetworkGateways_Reset")).toBe(true);
    expect(
      SDK_ENDPOINTS.filter((endpoint) => endpoint.path === GATEWAY_PATH).map((endpoint) => endpoint.method)
    ).toEqual(["DELETE", "GET", "PATCH", "PUT"]);
  });

  test("fillPath substitutes and encodes path variables", () => {
    expect(fillPath("/a/{id}/b", { id: "x y" })).toBe("/a/x%20y/b");
    expect(() => fillPath("/a/{id}", {})).toThrow('Missing path parameter "id"');
  });

  test("tool names follow the snake_case convention", () => {
    expect(toolName("VirtualNetworkGateways_GetBgpPeerStatus")).toBe("virtual_network_gateways_get_bgp_peer_status");
    expect(toolName("VirtualNetworkGatewayConnections_List")).toBe("virtual_network_gateway_connections_list");
  });
});

describe("AzureClient", () => {
  test("lists connections with api-version query and bearer auth", async () => {
    const payload = { value: [{ name: "conn1" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AzureClient({ fetch, subscriptionId: SUB, token: "secret-token" });
    const result = await client.invoke("VirtualNetworkGatewayConnections_List", { resourceGroupName: RG });

    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/connections`);
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GATEWAY }, 201));
    const client = createClient({ fetch, subscriptionId: SUB });
    const body = { location: "centralus", properties: { gatewayType: "Vpn" } };
    const created = await client.invoke<{ name?: string }>("VirtualNetworkGateways_CreateOrUpdate", {
      resourceGroupName: RG,
      virtualNetworkGatewayName: GATEWAY,
      body,
    });

    expect(created.name).toBe(GATEWAY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/virtualNetworkGateways/${GATEWAY}`)).toBe(true);
  });

  test("getAdvertisedRoutes passes the peer query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ network: "10.0.0.0/16" }] }));
    const client = new AzureClient({ fetch, subscriptionId: SUB });
    const routes = await client.invoke<{ value?: { network?: string }[] }>(
      "VirtualNetworkGateways_GetAdvertisedRoutes",
      { resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY, peer: "10.1.2.3" }
    );

    expect(routes.value?.[0]?.network).toBe("10.0.0.0/16");
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("peer")).toBe("10.1.2.3");
    expect(url.pathname.endsWith("/getAdvertisedRoutes")).toBe(true);
  });

  test("optional query parameters are dropped when absent", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new AzureClient({ fetch, subscriptionId: SUB });
    await client.invoke("VirtualNetworkGateways_GetBgpPeerStatus", {
      resourceGroupName: RG,
      virtualNetworkGatewayName: GATEWAY,
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.has("peer")).toBe(false);
    expect(calls[0]?.method).toBe("POST");
  });

  test("text responses are returned verbatim for supportedVpnDevices", async () => {
    const xml = '<RpVpnDeviceList version="1.0"></RpVpnDeviceList>';
    const { fetch } = mockFetch(() => new Response(xml, { status: 200 }));
    const client = new AzureClient({ fetch, subscriptionId: SUB });
    const result = await client.invoke<string>("VirtualNetworkGateways_SupportedVpnDevices", {
      resourceGroupName: RG,
      virtualNetworkGatewayName: GATEWAY,
    });
    expect(result).toBe(xml);
  });

  test("delete resolves with an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new AzureClient({ fetch, subscriptionId: SUB });
    await expect(
      client.invoke("VirtualNetworkGatewayConnections_Delete", {
        resourceGroupName: RG,
        virtualNetworkGatewayConnectionName: CONNECTION,
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: "key" })
    );
    const client = new AzureClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    const key = await client.invoke<{ value?: string }>("VirtualNetworkGatewayConnections_GetSharedKey", {
      resourceGroupName: RG,
      virtualNetworkGatewayConnectionName: CONNECTION,
    });
    expect(key.value).toBe("key");
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body after exhausting retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new AzureClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .invoke("VirtualNetworkGateways_ResetVpnClientSharedKey", {
        resourceGroupName: RG,
        virtualNetworkGatewayName: GATEWAY,
      })
      .catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 client error", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new AzureClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(
      client.invoke("LocalNetworkGateways_Get", { resourceGroupName: RG, localNetworkGatewayName: "lgw" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AzureClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(
      client.invoke("VirtualNetworkGateways_Get", { resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and missing subscription ids", () => {
    const client = new AzureClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");

    const noSub = new AzureClient({ fetch: mockFetch(() => json({})).fetch });
    return expect(noSub.invoke("VirtualNetworkGateways_List", { resourceGroupName: RG })).rejects.toThrow(
      'Missing path parameter "subscriptionId"'
    );
  });

  test("rejects an unknown operation id", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new AzureClient({ fetch, subscriptionId: SUB });
    await expect(client.invoke("VirtualNetworkGateways_Nope", {})).rejects.toThrow("Unknown operation");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new AzureClient({ fetch, subscriptionId: SUB, token: "abc\r\nX-Evil: 1" });
    await expect(
      client.invoke("VirtualNetworkGateways_Get", { resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AzureClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(
      client.invoke(
        "VirtualNetworkGateways_Get",
        { resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(32);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(32);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("connection get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CONNECTION }));
    const tools = createMcpTools(new AzureClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateway_connections_get");
    if (!tool) {
      throw new Error("connection get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, virtualNetworkGatewayConnectionName: CONNECTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"name":"${CONNECTION}"}`);
    expect(calls).toHaveLength(1);
  });

  test("shared key reset validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ keyLength: 128 }));
    const server = createMcpServer(new AzureClient({ fetch, subscriptionId: SUB }));
    const name = "virtual_network_gateway_connections_reset_shared_key";

    const invalid = await server.callTool(name, {
      resourceGroupName: RG,
      virtualNetworkGatewayConnectionName: CONNECTION,
      body: { keyLength: 999 },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const valid = await server.callTool(name, {
      resourceGroupName: RG,
      virtualNetworkGatewayConnectionName: CONNECTION,
      body: { keyLength: 128 },
    });
    expect(valid.isError).toBeUndefined();
    expect(valid.content[0]?.text).toBe('{"keyLength":128}');
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/sharedkey/reset")).toBe(true);
  });

  test("HTTP failures are reported as tool errors with status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new AzureClient({ fetch, subscriptionId: SUB, maxRetries: 0 }));
    const failure = await server.callTool("virtual_network_gateways_get", {
      resourceGroupName: RG,
      virtualNetworkGatewayName: GATEWAY,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new AzureClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(32);
    expect(server.name).toBe("apisguru-apis-azure.com-network-virtualnetworkgateway-2019-06-01-swagger");
  });

  test("query parameters reach the request URL through a tool", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new AzureClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("virtual_network_gateways_reset", {
      resourceGroupName: RG,
      virtualNetworkGatewayName: GATEWAY,
      gatewayVip: "10.0.0.1",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("gatewayVip")).toBe("10.0.0.1");
  });
});
