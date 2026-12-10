import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LocalNetworkGateway,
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

const GATEWAY: VirtualNetworkGateway = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/virtualNetworkGateways/gw",
  name: "gw",
  location: "westus",
  properties: {
    gatewayType: "Vpn",
    vpnType: "RouteBased",
    enableBgp: false,
    sku: { name: "Basic", tier: "Basic", capacity: 2 },
    provisioningState: "Succeeded",
  },
};

const LOCAL_GATEWAY: LocalNetworkGateway = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/localNetworkGateways/lng",
  name: "lng",
  location: "westus",
  properties: { gatewayIpAddress: "10.1.1.1", localNetworkAddressSpace: { addressPrefixes: ["10.1.0.0/16"] } },
};

const CONNECTION: VirtualNetworkGatewayConnection = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/connections/c1",
  name: "c1",
  location: "westus",
  properties: { connectionType: "IPsec", connectionStatus: "Connected", routingWeight: 0 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(17);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("virtualNetworkGatewaysList hits the collection path with api-version", async () => {
    const payload = { value: [GATEWAY], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworkGatewaysList({ subscriptionId: "sub", resourceGroupName: "rg" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/virtualNetworkGateways"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("interpolates and percent-encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = createClient({ fetch });
    const result = await client.virtualNetworkGatewaysGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      virtualNetworkGatewayName: "gw one",
    });
    expect(result).toEqual(GATEWAY);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.Network/virtualNetworkGateways/gw%20one"
    );
  });

  test("createOrUpdate sends PUT with a JSON body and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.virtualNetworkGatewaysCreateOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg", virtualNetworkGatewayName: "gw" },
      { location: "westus" }
    );
    expect(result).toEqual(GATEWAY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("shared key operations use GET, PUT and POST on their dedicated paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/sharedkey/reset")) {
        return json({ keyLength: 128 }, 200);
      }
      return json({ value: "secret-key" });
    });
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: "sub", resourceGroupName: "rg", virtualNetworkGatewayConnectionName: "c1" };
    expect(await client.virtualNetworkGatewayConnectionsGetSharedKey(params)).toEqual({ value: "secret-key" });
    expect(await client.virtualNetworkGatewayConnectionsSetSharedKey(params, { value: "next" })).toEqual({
      value: "secret-key",
    });
    expect(await client.virtualNetworkGatewayConnectionsResetSharedKey(params, { keyLength: 128 })).toEqual({
      keyLength: 128,
    });
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "POST"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/connections/c1/sharedkey/reset"
    );
  });

  test("delete operations issue DELETE and tolerate an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    expect(
      await client.localNetworkGatewaysDelete({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        localNetworkGatewayName: "lng",
      })
    ).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("localNetworkGatewaysList returns the ARM list envelope", async () => {
    const payload = { value: [LOCAL_GATEWAY] };
    const { fetch } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    expect(await client.localNetworkGatewaysList({ subscriptionId: "sub", resourceGroupName: "rg" })).toEqual(
      payload
    );
  });

  test("virtualNetworkGatewayConnectionsList returns the connection envelope", async () => {
    const payload = { value: [CONNECTION] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    expect(
      await client.virtualNetworkGatewayConnectionsList({ subscriptionId: "sub", resourceGroupName: "rg" })
    ).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/connections"
    );
  });

  test("generatevpnclientpackage posts the architecture and returns the package URL", async () => {
    const { fetch, calls } = mockFetch(() => json("https://storage.example/package.zip", 202));
    const client = new OrchidClient({ fetch });
    const url = await client.virtualNetworkGatewaysGeneratevpnclientpackage(
      { subscriptionId: "sub", resourceGroupName: "rg", virtualNetworkGatewayName: "gw" },
      { ProcessorArchitecture: "Amd64" }
    );
    expect(url).toBe("https://storage.example/package.zip");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ ProcessorArchitecture: "Amd64" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.virtualNetworkGatewaysGet({ subscriptionId: "sub", resourceGroupName: "rg", virtualNetworkGatewayName: "gw" })
    ).resolves.toEqual(GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .virtualNetworkGatewaysList({ subscriptionId: "sub", resourceGroupName: "rg" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.localNetworkGatewaysGet({ subscriptionId: "sub", resourceGroupName: "rg", localNetworkGatewayName: "lng" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.virtualNetworkGatewaysList({ subscriptionId: "sub", resourceGroupName: "rg" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Network/virtualNetworkGateways")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.virtualNetworkGatewaysGet({ subscriptionId: "", resourceGroupName: "rg", virtualNetworkGatewayName: "gw" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nInjected: 1", maxRetries: 0 });
    await expect(
      client.virtualNetworkGatewaysList({ subscriptionId: "sub", resourceGroupName: "rg" })
    ).rejects.toThrow("Invalid CRLF sequence");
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
      client.virtualNetworkGatewaysList({ subscriptionId: "sub", resourceGroupName: "rg" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(17);
    expect(new Set(keys).size).toBe(17);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_network_gateways_list handler executes the SDK call", async () => {
    const payload = { value: [GATEWAY] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_list");
    if (!tool) {
      throw new Error("virtual_network_gateways_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", resourceGroupName: "rg" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("virtual_network_gateways_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_network_gateways_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("virtual_network_gateways_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      virtualNetworkGatewayName: "gw",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("connection create_or_update handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION, 200));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateway_connections_create_or_update");
    if (!tool) {
      throw new Error("connection create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      virtualNetworkGatewayConnectionName: "c1",
      body: { location: "westus", properties: { connectionType: "IPsec" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { connectionType: "IPsec" },
    });
  });

  test("local_network_gateways_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "local_network_gateways_delete");
    if (!tool) {
      throw new Error("local_network_gateways_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      localNetworkGatewayName: "lng",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("lists tools, returns serialized data and errors for unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const ok = await server.callTool("virtual_network_gateways_list", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ value: [] }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
