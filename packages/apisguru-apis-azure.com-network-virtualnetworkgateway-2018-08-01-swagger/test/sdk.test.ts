import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VirtualNetworkGatewayClient,
  createClient,
  type FetchLike,
  type VirtualNetworkGatewayConnection,
} from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const GW = "vpngw";
const CONN = "connS2S";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the spec", () => {
    const expected = [
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/connections`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnclientipsecparameters`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/reset`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/resetvpnclientsharedkey`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices`,
    ];
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(expected);
    expect(SDK_ENDPOINTS).toHaveLength(31);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("VirtualNetworkGatewayClient", () => {
  test("listVirtualNetworkGateways targets the management host with api-version and auth", async () => {
    const payload = { value: [{ name: GW }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new VirtualNetworkGatewayClient({ fetch, token: "secret-token" });
    const result = await client.listVirtualNetworkGateways(SUB, RG);
    expect(result.data).toEqual(payload);
    expect(result.status).toBe(200);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworkGateways`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getAdvertisedRoutes forwards the peer query and decodes routes", async () => {
    const payload = { value: [{ network: "10.0.0.0/16", nextHop: "10.0.0.1", weight: 0 }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getAdvertisedRoutes(SUB, RG, GW, "10.0.0.1");
    expect(result.data).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworkGateways/${GW}/getAdvertisedRoutes`
    );
    expect(url.searchParams.get("peer")).toBe("10.0.0.1");
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
  });

  test("createOrUpdateConnection sends a JSON body and returns long-running headers", async () => {
    const body: VirtualNetworkGatewayConnection = {
      location: "centralus",
      properties: { connectionType: "IPsec", routingWeight: 0 },
    };
    const { fetch, calls } = mockFetch(() =>
      json(body, 201, { Location: "https://management.azure.com/op/1", "Retry-After": "10" })
    );
    const client = new VirtualNetworkGatewayClient({ fetch });
    const result = await client.createOrUpdateConnection(SUB, RG, CONN, body);
    expect(result.status).toBe(201);
    expect(result.data).toEqual(body);
    expect(result.location).toBe("https://management.azure.com/op/1");
    expect(result.retryAfter).toBe("10");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("shared key operations use the dedicated sub-paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: "AzureAbc123" })
        : call === 2
          ? json({ keyLength: 128 })
          : new Response(null, { status: 204 })
    );
    const client = new VirtualNetworkGatewayClient({ fetch });
    const shared = await client.getConnectionSharedKey(SUB, RG, CONN);
    expect(shared.data).toEqual({ value: "AzureAbc123" });
    const reset = await client.resetConnectionSharedKey(SUB, RG, CONN, { keyLength: 128 });
    expect(reset.data).toEqual({ keyLength: 128 });
    await client.deleteConnection(SUB, RG, CONN);

    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/connections/${CONN}/sharedkey`)).toBe(true);
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith(`/connections/${CONN}/sharedkey/reset`)).toBe(true);
    expect(calls[2]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const gateways = { value: [{ name: GW }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(gateways)
    );
    const client = new VirtualNetworkGatewayClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    const ok = await client.listVirtualNetworkGateways(SUB, RG);
    expect(ok.data).toEqual(gateways);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new VirtualNetworkGatewayClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listLocalNetworkGateways(SUB, RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing params, malformed JSON and header injection", async () => {
    const client = new VirtualNetworkGatewayClient({ fetch: mockFetch(() => json({})).fetch, maxRetries: 0 });
    await expect(client.getVirtualNetworkGateway(SUB, "..", GW)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getVirtualNetworkGateway(SUB, "", GW)).rejects.toThrow("Missing path parameter");
    expect(() => new VirtualNetworkGatewayClient({ baseUrl: "ftp://example.test" }).buildUrl("/p")).toThrow(
      "Unsupported protocol"
    );
    expect(client.buildUrl("//evil.test/steal").origin).toBe("https://management.azure.com");
    expect(client.buildUrl("/subscriptions/x").searchParams.get("api-version")).toBeNull();

    const malformed = new VirtualNetworkGatewayClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listVirtualNetworkGateways(SUB, RG)).rejects.toThrow("Malformed JSON response");

    const tokenInjection = new VirtualNetworkGatewayClient({
      fetch: mockFetch(() => json({})).fetch,
      token: "abc\r\nX-Injected: 1",
    });
    await expect(tokenInjection.listLocalNetworkGateways(SUB, RG)).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS).toHaveLength(31);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("gateways_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: GW }] }));
    const tools = createMcpTools(new VirtualNetworkGatewayClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "gateways_list");
    if (!tool) {
      throw new Error("gateways_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":200,"data":{"value":[{"name":"vpngw"}]}}');
  });

  test("gateways_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new VirtualNetworkGatewayClient({ fetch }));
    const invalid = await server.callTool("gateways_get", {
      subscriptionId: "",
      resourceGroupName: RG,
      virtualNetworkGatewayName: GW,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("gateways_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: GW,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("connections_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const payload = { properties: { connectionType: "IPsec" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const server = createMcpServer(new VirtualNetworkGatewayClient({ fetch }));
    const result = await server.callTool("connections_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayConnectionName: CONN,
      body: { properties: { connectionType: "IPsec", routingWeight: 0 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { connectionType: "IPsec", routingWeight: 0 },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });
});
