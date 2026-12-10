import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type VirtualNetworkGateway,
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

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg1" };
const GATEWAY_PARAMS = { ...SCOPE, virtualNetworkGatewayName: "vpngw" };
const CONNECTION_PARAMS = { ...SCOPE, virtualNetworkGatewayConnectionName: "connS2S" };

const GATEWAY: VirtualNetworkGateway = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkGateways/vpngw",
  name: "vpngw",
  location: "centralus",
  type: "Microsoft.Network/virtualNetworkGateways",
  properties: { gatewayType: "Vpn", vpnType: "RouteBased" },
};

const CONNECTION_RESOURCE: VirtualNetworkGatewayConnection = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/connections/connS2S",
  name: "connS2S",
  properties: { connectionType: "IPsec", routingWeight: 0 },
};

describe("SDK endpoint manifest", () => {
  test("declares one entry for each of the 30 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(30);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("virtualNetworkGatewaysList hits the gateway collection with api-version", async () => {
    const payload = { value: [GATEWAY] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworkGatewaysList(SCOPE);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkGateways"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and the bearer token is forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.virtualNetworkGatewaysGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      virtualNetworkGatewayName: "vpngw/1",
    });
    expect(result).toEqual(GATEWAY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/virtualNetworkGateways/vpngw%2F1"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("connectionsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION_RESOURCE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworkGatewayConnectionsCreateOrUpdate({
      ...CONNECTION_PARAMS,
      body: CONNECTION_RESOURCE,
    });
    expect(result.name).toBe("connS2S");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONNECTION_RESOURCE);
  });

  test("resetSharedKey posts the body to the sharedkey/reset path", async () => {
    const { fetch, calls } = mockFetch(() => json({ keyLength: 128 }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworkGatewayConnectionsResetSharedKey({
      ...CONNECTION_PARAMS,
      body: { keyLength: 128 },
    });
    expect(result.keyLength).toBe(128);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/connections/connS2S/sharedkey/reset"
    );
  });

  test("getAdvertisedRoutes forwards the required peer query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.virtualNetworkGatewaysGetAdvertisedRoutes({ ...GATEWAY_PARAMS, peer: "test" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("peer")).toBe("test");
    expect(url.pathname.endsWith("/getAdvertisedRoutes")).toBe(true);
  });

  test("localNetworkGatewaysDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.localNetworkGatewaysDelete({
      ...SCOPE,
      localNetworkGatewayName: "localgw",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualNetworkGatewaysGet(GATEWAY_PARAMS)).resolves.toEqual(GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualNetworkGatewaysList(SCOPE).catch((err: unknown) => err);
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
    await expect(client.virtualNetworkGatewaysList(SCOPE)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text for non-JSON success bodies (XML device script)", async () => {
    const xml = "<RpVpnDeviceList version=\"1.0\" />";
    const { fetch } = mockFetch(() => new Response(xml, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.virtualNetworkGatewaysSupportedVpnDevices(GATEWAY_PARAMS)).resolves.toBe(xml);
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    expect(() =>
      client.virtualNetworkGatewaysGet({ ...SCOPE, virtualNetworkGatewayName: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\ninjected" });
    await expect(client.virtualNetworkGatewaysGet(GATEWAY_PARAMS)).rejects.toThrow("CRLF");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.virtualNetworkGatewaysList(SCOPE, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(30);
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(30);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/connections"
    );
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("gateways_list handler executes the SDK call", async () => {
    const payload = { value: [GATEWAY] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "gateways_list");
    if (!entry) {
      throw new Error("gateways_list tool missing");
    }
    const result = await entry.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("gateways_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("gateways_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("gateways_get", GATEWAY_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("connections_delete returns null for an empty 204 and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("connections_delete", CONNECTION_PARAMS);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(30);
  });
});
