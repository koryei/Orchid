import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  findEndpoint,
  type FetchLike,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolName } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const GATEWAY: JsonObject = {
  name: "vpngw",
  location: "centralus",
  type: "Microsoft.Network/virtualNetworkGateways",
  properties: { vpnType: "RouteBased", gatewayType: "Vpn" },
};

const GATEWAY_PATH = "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkGateways/vpngw";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("rows are parseable and findEndpoint resolves every operationId", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
      expect(findEndpoint(endpoint.operationId)?.method).toBe(endpoint.method);
    }
    expect(findEndpoint("Missing_Operation")).toBeUndefined();
  });
});

describe("OrchidClient", () => {
  test("interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch });
    const result = await client.call<JsonObject>("VirtualNetworkGateways_Get", {
      params: { subscriptionId: "sub id", resourceGroupName: "rg1", virtualNetworkGatewayName: "vpngw" },
    });
    expect(result).toEqual(GATEWAY);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkGateways/vpngw"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("issues PUT with a JSON body and a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "AzureAbc123" }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.call<{ value: string }>("VirtualNetworkGatewayConnections_SetSharedKey", {
      params: { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkGatewayConnectionName: "connS2S" },
      body: { value: "AzureAbc123" },
    });
    expect(result.value).toBe("AzureAbc123");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/connections/connS2S/sharedkey"
    );
  });

  test("sends query parameters such as the required peer", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.call("VirtualNetworkGateways_GetAdvertisedRoutes", {
      params: { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkGatewayName: "vpngw" },
      query: { peer: "10.0.0.1" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(`${GATEWAY_PATH}/getAdvertisedRoutes`);
    expect(url.searchParams.get("peer")).toBe("10.0.0.1");
  });

  test("omits undefined query values and tolerates a 202", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.call("VirtualNetworkGateways_Reset", {
      params: { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkGatewayName: "vpngw" },
      query: { gatewayVip: undefined },
    });
    expect(result).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("gatewayVip")).toBe(false);
    expect(calls[0]?.method).toBe("POST");
  });

  test("returns a plain string body unchanged", async () => {
    const script = "! Microsoft Corporation\r\ncrypto ikev2 proposal SwaggerS2S-proposal\r\n";
    const { fetch } = mockFetch(() => json(script));
    const client = new OrchidClient({ fetch });
    const result = await client.call("VirtualNetworkGateways_VpnDeviceConfigurationScript", {
      params: { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkGatewayConnectionName: "vpngw" },
      body: { vendor: "Cisco", deviceFamily: "ISR", firmwareVersion: "IOS 15.1" },
    });
    expect(result).toBe(script);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.call("VirtualNetworkGateways_Get", {
        params: { subscriptionId: "s", resourceGroupName: "rg", virtualNetworkGatewayName: "g" },
      })
    ).resolves.toEqual(GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .call("LocalNetworkGateways_List", { params: { subscriptionId: "s", resourceGroupName: "rg" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.call("VirtualNetworkGateways_List", { params: { subscriptionId: "s", resourceGroupName: "rg" } })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.call("VirtualNetworkGateways_List", { params: { subscriptionId: "s", resourceGroupName: "rg" } })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unknown operations and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.call("Nope_Nope")).toThrow("Unknown operation");
    expect(() => fillPath("/subscriptions/{subscriptionId}", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(fillPath("/a/{x}/b/{y}", { x: "1", y: "2" })).toBe("/a/1/b/2");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const http = new OrchidClient({ baseUrl: "http://management.azure.com" });
    expect(http.buildUrl("/subscriptions").origin).toBe("http://management.azure.com");
  });

  test("rejects CRLF header injection", async () => {
    const crlf = new OrchidClient({ headers: { "X-Test": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch });
    await expect(
      crlf.call("VirtualNetworkGateways_List", { params: { subscriptionId: "s", resourceGroupName: "rg" } })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(31);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("schemas require every path parameter of the operation", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "VirtualNetworkGateways_Get");
    if (!tool) {
      throw new Error("VirtualNetworkGateways_Get tool missing");
    }
    const missing = tool.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "rg" });
    expect(missing.success).toBe(false);
    const ok = tool.inputSchema.safeParse({
      subscriptionId: "s",
      resourceGroupName: "rg",
      virtualNetworkGatewayName: "g",
      query: { peer: "10.0.0.1" },
    });
    expect(ok.success).toBe(true);
  });

  test("tool names are snake_case derivations of the operationId", () => {
    expect(toolName("VirtualNetworkGateways_List")).toBe("virtual_network_gateways_list");
    expect(toolName("VirtualNetworkGatewayConnections_CreateOrUpdate")).toBe(
      "virtual_network_gateway_connections_create_or_update"
    );
  });

  test("list handler executes the SDK call", async () => {
    const payload = { value: [GATEWAY] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_list");
    if (!tool) {
      throw new Error("virtual_network_gateways_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "s", resourceGroupName: "rg" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_network_gateways_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("virtual_network_gateways_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      virtualNetworkGatewayName: "g",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("serializes the empty result of a 202 operation", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("virtual_network_gateways_reset_vpn_client_shared_key", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      virtualNetworkGatewayName: "g",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient());
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });
});
