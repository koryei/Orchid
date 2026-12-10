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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const GATEWAY = "vpngw";
const CONNECTION = "connS2S";
const BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network`;
const TEMPLATE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

describe("SDK endpoint manifest", () => {
  test("covers all 36 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(36);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/")).toBe(true);
    }
    const expected = [
      `GET ${TEMPLATE}/connections`,
      `DELETE ${TEMPLATE}/connections/{virtualNetworkGatewayConnectionName}`,
      `GET ${TEMPLATE}/connections/{virtualNetworkGatewayConnectionName}`,
      `PATCH ${TEMPLATE}/connections/{virtualNetworkGatewayConnectionName}`,
      `PUT ${TEMPLATE}/connections/{virtualNetworkGatewayConnectionName}`,
      `GET ${TEMPLATE}/connections/{virtualNetworkGatewayConnectionName}/sharedkey`,
      `PUT ${TEMPLATE}/connections/{virtualNetworkGatewayConnectionName}/sharedkey`,
      `POST ${TEMPLATE}/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`,
      `POST ${TEMPLATE}/connections/{virtualNetworkGatewayConnectionName}/startPacketCapture`,
      `POST ${TEMPLATE}/connections/{virtualNetworkGatewayConnectionName}/stopPacketCapture`,
      `POST ${TEMPLATE}/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript`,
      `GET ${TEMPLATE}/localNetworkGateways`,
      `DELETE ${TEMPLATE}/localNetworkGateways/{localNetworkGatewayName}`,
      `GET ${TEMPLATE}/localNetworkGateways/{localNetworkGatewayName}`,
      `PATCH ${TEMPLATE}/localNetworkGateways/{localNetworkGatewayName}`,
      `PUT ${TEMPLATE}/localNetworkGateways/{localNetworkGatewayName}`,
      `GET ${TEMPLATE}/virtualNetworkGateways`,
      `DELETE ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      `GET ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      `PATCH ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      `PUT ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      `GET ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/connections`,
      `POST ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage`,
      `POST ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile`,
      `POST ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes`,
      `POST ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus`,
      `POST ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes`,
      `POST ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getVpnClientConnectionHealth`,
      `POST ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnclientipsecparameters`,
      `POST ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl`,
      `POST ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/reset`,
      `POST ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/resetvpnclientsharedkey`,
      `POST ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters`,
      `POST ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/startPacketCapture`,
      `POST ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/stopPacketCapture`,
      `POST ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices`,
    ];
    expect(expected.filter((key) => !keys.includes(key))).toEqual([]);
    expect(keys.filter((key) => !expected.includes(key))).toEqual([]);
  });
});

describe("OrchidClient", () => {
  test("listVirtualNetworkGateways sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: GATEWAY, properties: { vpnType: "RouteBased" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.listVirtualNetworkGateways({ resourceGroupName: RG })).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${BASE}/virtualNetworkGateways`);
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getVirtualNetworkGateway encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GATEWAY }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.getVirtualNetworkGateway({ resourceGroupName: "rg 1", virtualNetworkGatewayName: GATEWAY });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%201/providers/Microsoft.Network/virtualNetworkGateways/${GATEWAY}`
    );
  });

  test("createOrUpdateConnection PUTs the JSON body", async () => {
    const body = {
      location: "centralus",
      properties: {
        connectionType: "IPsec",
        virtualNetworkGateway1: {
          id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkGateways/vpngw",
          properties: { vpnType: "RouteBased" },
        },
        sharedKey: "Abc123",
      },
    };
    const { fetch, calls } = mockFetch(() => json({ name: CONNECTION }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdateConnection(
      { resourceGroupName: RG, virtualNetworkGatewayConnectionName: CONNECTION },
      body
    );
    expect(result.name).toBe(CONNECTION);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/connections/${CONNECTION}`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("getAdvertisedRoutes forwards the peer query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ network: "10.0.0.0/16" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const routes = await client.getAdvertisedRoutes(
      { resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY },
      "10.0.0.1"
    );
    expect(routes.value?.[0]?.network).toBe("10.0.0.0/16");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(`${BASE}/virtualNetworkGateways/${GATEWAY}/getAdvertisedRoutes`);
    expect(url.searchParams.get("peer")).toBe("10.0.0.1");
  });

  test("text-returning operations keep the raw body", async () => {
    const xml = "<RpVpnDeviceList version=\"1.0\"></RpVpnDeviceList>";
    const { fetch, calls } = mockFetch(() => new Response(xml, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.supportedVpnDevices({ resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY })
    ).resolves.toBe(xml);
    expect(calls[0]?.method).toBe("POST");
  });

  test("shared key helpers round-trip and reset", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/sharedkey/reset")) {
        return json({ keyLength: 128 });
      }
      return json({ value: "AzureAbc123" });
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const key = await client.getConnectionSharedKey({
      resourceGroupName: RG,
      virtualNetworkGatewayConnectionName: CONNECTION,
    });
    expect(key.value).toBe("AzureAbc123");
    await client.setConnectionSharedKey(
      { resourceGroupName: RG, virtualNetworkGatewayConnectionName: CONNECTION },
      { value: "AzureAbc123" }
    );
    const reset = await client.resetConnectionSharedKey(
      { resourceGroupName: RG, virtualNetworkGatewayConnectionName: CONNECTION },
      { keyLength: 128 }
    );
    expect(reset.keyLength).toBe(128);
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[2]?.method).toBe("POST");
  });

  test("delete helpers accept 202/204 responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.deleteConnection({ resourceGroupName: RG, virtualNetworkGatewayConnectionName: CONNECTION })
    ).resolves.toBeUndefined();
    await expect(
      client.deleteVirtualNetworkGateway({ resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, subscriptionId: SUB });
    await expect(client.listLocalNetworkGateways({ resourceGroupName: RG })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUB });
    const error = await client.listConnections({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3, subscriptionId: SUB });
    const error = await client.listVirtualNetworkGateways({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(unauthorized.calls).toHaveLength(1);
  });

  test("rejects malformed JSON payloads", async () => {
    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0, subscriptionId: SUB });
    const error = await broken.listLocalNetworkGateways({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
    expect(malformed.calls).toHaveLength(1);
  });

  test("rejects unsafe base urls, unsafe path values and missing subscription ids", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Network")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listConnections({ resourceGroupName: RG })).toThrow("subscriptionId");
    expect(() => client.listConnections({ resourceGroupName: "../escape", subscriptionId: SUB })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("aborts in-flight requests through the caller signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(() => {
      controller.abort();
      throw new Error("aborted");
    });
    const client = new OrchidClient({ fetch, maxRetries: 0, subscriptionId: SUB });
    await expect(client.listConnections({ resourceGroupName: RG }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_network_gateways_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GATEWAY }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_get");
    if (!tool) {
      throw new Error("virtual_network_gateways_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: GATEWAY }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/virtualNetworkGateways/${GATEWAY}`);
  });

  test("local_network_gateways_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("local_network_gateways_create_or_update", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("local_network_gateways_create_or_update", {
      resourceGroupName: RG,
      localNetworkGatewayName: "localgw",
      body: { properties: { gatewayIpAddress: "11.12.13.14" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("packet capture handler returns the raw text payload", async () => {
    const { fetch } = mockFetch(() => new Response("\"{\"Status\":\"Successful\",\"Data\":null}\"", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("virtual_network_gateways_start_packet_capture", {
      resourceGroupName: RG,
      virtualNetworkGatewayName: GATEWAY,
      body: { filterData: "proto 500" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Successful");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
