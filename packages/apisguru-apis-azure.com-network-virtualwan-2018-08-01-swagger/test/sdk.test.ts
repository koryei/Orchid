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

const SUB = "sub-1";
const RG = "rg1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(43);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(43);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans`
    );
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/vpnConfiguration`
    );
    expect(keys).toContain(
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}`
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("virtualWansList expands the subscription path and api-version", async () => {
    const payload = { value: [{ name: "wan1" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualWansList({ subscriptionId: SUB });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/virtualWans`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("vpnConnectionsGet fills nested path parameters and auth header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vpnConnection1" }));
    const client = createClient({ fetch, token: "secret-token" });
    await client.vpnConnectionsGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      gatewayName: "gateway1",
      connectionName: "vpnConnection1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/vpnGateways/gateway1/vpnConnections/vpnConnection1`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("p2sVpnGatewaysGenerateVpnProfile posts a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ profileUrl: "https://blob/profile" }));
    const client = new OrchidClient({ fetch });
    const response = await client.p2sVpnGatewaysGenerateVpnProfile(
      { subscriptionId: SUB, resourceGroupName: RG, gatewayName: "p2sVpnGateway1" },
      { authenticationMethod: "EAPTLS" }
    );
    expect(response.profileUrl).toBe("https://blob/profile");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ authenticationMethod: "EAPTLS" });
  });

  test("virtualWansUpdateTags issues PATCH with a tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "wan1", tags: { key1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.virtualWansUpdateTags(
      { subscriptionId: SUB, resourceGroupName: RG, virtualWANName: "wan1" },
      { tags: { key1: "value1" } }
    );
    expect(updated.tags).toEqual({ key1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key1: "value1" } });
  });

  test("vpnSitesDelete tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.vpnSitesDelete({ subscriptionId: SUB, resourceGroupName: RG, vpnSiteName: "s1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("honours a custom baseUrl and api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.virtualHubsListByResourceGroup({
      subscriptionId: SUB,
      resourceGroupName: RG,
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      `/api/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualHubs`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("invoke rejects a path template with missing parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.invoke("VpnSites_Get", { path: { subscriptionId: SUB } })).rejects.toThrow(
      "Missing path parameter"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.vpnSitesList({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualHubsList({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.vpnGatewaysList({ subscriptionId: SUB })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.vpnSitesList({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.vpnSitesList({ subscriptionId: SUB, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions/sub-1")
    ).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.vpnSitesList({ subscriptionId: SUB })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_wans_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "wan1", location: "West US" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_wans_get");
    if (!tool) {
      throw new Error("virtual_wans_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualWANName: "wan1",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      name: "wan1",
      location: "West US",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualWans/wan1`
    );
  });

  test("callTool validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("vpn_gateways_list", { subscriptionId: 5 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("vpn_gateways_list", { subscriptionId: SUB });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("hub_virtual_network_connections_get forwards connectionName", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "connection1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("hub_virtual_network_connections_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualHubName: "virtualHub1",
      connectionName: "connection1",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualHubs/virtualHub1/hubVirtualNetworkConnections/connection1`
    );
  });

  test("tool handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("vpn_sites_list", { subscriptionId: SUB });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
