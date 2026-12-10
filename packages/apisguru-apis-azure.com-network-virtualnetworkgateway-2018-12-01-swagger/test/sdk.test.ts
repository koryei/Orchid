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

const SUB = "subid";
const RG = "rg1";

describe("SDK endpoint manifest", () => {
  test("covers all 31 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(31);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(31);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus"
    );
  });
});

describe("OrchidClient", () => {
  test("lists connections with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "conn1" }] }));
    const client = new OrchidClient({ fetch, token: "tok" });
    const result = await client.virtualNetworkGatewayConnectionsList(SUB, RG);
    expect(result.value).toEqual([{ name: "conn1" }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/connections`);
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get gateway encodes path segments and sends no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vpngw", id: "/id" }));
    const client = createClient({ fetch });
    const gateway = await client.virtualNetworkGatewaysGet(SUB, "rg 1", "vpngw/1");
    expect(gateway.name).toBe("vpngw");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%201/providers/Microsoft.Network/virtualNetworkGateways/vpngw%2F1`
    );
    expect(calls[0]?.body).toBeUndefined();
  });

  test("set shared key sends a JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "AzureAbc123" }));
    const client = new OrchidClient({ fetch });
    const key = await client.virtualNetworkGatewayConnectionsSetSharedKey(SUB, RG, "connS2S", {
      value: "AzureAbc123",
    });
    expect(key.value).toBe("AzureAbc123");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ value: "AzureAbc123" }));
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/sharedkey")).toBe(true);
  });

  test("get advertised routes forwards the peer query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ network: "10.0.0.0/16" }] }));
    const client = new OrchidClient({ fetch });
    const routes = await client.virtualNetworkGatewaysGetAdvertisedRoutes(SUB, RG, "vpngw", "10.0.0.1");
    expect(routes.value?.[0]?.network).toBe("10.0.0.0/16");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("peer")).toBe("10.0.0.1");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
  });

  test("optional query parameters are omitted when undefined", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.virtualNetworkGatewaysGetBgpPeerStatus(SUB, RG, "vpngw");
    expect(new URL(calls[0]?.url ?? "").searchParams.has("peer")).toBe(false);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.localNetworkGatewaysList(SUB, RG)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualNetworkGatewaysList(SUB, RG).catch((err: unknown) => err);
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
    await expect(client.localNetworkGatewaysGet(SUB, RG, "localgw")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysList(SUB, RG)).rejects.toThrow("Malformed JSON response");
  });

  test("empty 202 body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.virtualNetworkGatewaysDelete(SUB, RG, "vpngw")).resolves.toBeUndefined();
  });

  test("missing path parameter is rejected before any request", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/x", {
        subscriptionId: SUB,
      })
    ).toThrow("Missing path parameter: resourceGroupName");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("rejects when no subscription id is available", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.virtualNetworkGatewaysList("", RG)).rejects.toThrow("Missing path parameter: subscriptionId");
  });

  test("uses the constructor subscription when the call omits it", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "configured" });
    await client.virtualNetworkGatewaysList("", RG);
    expect(new URL(calls[0]?.url ?? "").pathname.startsWith("/subscriptions/configured/")).toBe(true);
    expect(client.defaultSubscriptionId).toBe("configured");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.virtualNetworkGatewaysList(SUB, RG)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysList(SUB, RG, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(31);
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(31);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "lgw" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "local_network_gateways_list");
    if (!tool) {
      throw new Error("local_network_gateways_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"lgw"}]}');
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_network_gateways_get", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_network_gateways_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "vpngw",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("posted body tool serializes its payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ saLifeTimeSeconds: 86473 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_set_vpnclient_ipsec_parameters");
    if (!tool) {
      throw new Error("set vpnclient ipsec parameters tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "vpngw",
      saLifeTimeSeconds: 86473,
      saDataSizeKilobytes: 429497,
      ipsecEncryption: "AES256",
      ipsecIntegrity: "SHA256",
      ikeEncryption: "AES256",
      ikeIntegrity: "SHA384",
      dhGroup: "DHGroup2",
      pfsGroup: "PFS2",
    });
    expect(result.isError).toBeUndefined();
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.ipsecEncryption).toBe("AES256");
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });
});
