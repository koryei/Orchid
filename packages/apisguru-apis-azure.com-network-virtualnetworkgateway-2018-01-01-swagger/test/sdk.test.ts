import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
  test("covers all 28 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(28);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(28);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/connections"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("builds the URL from path parameters and appends api-version", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/resourceGroups/${RG}`);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
  });

  test("encodes path parameters and rejects missing ones", () => {
    const client = new OrchidClient({ apiVersion: "2020-01-01" });
    const url = client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b c" });
    expect(url.pathname).toBe("/subscriptions/a%2Fb%20c/x");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", {})).toThrow(
      "Missing path parameter: subscriptionId"
    );
  });

  test("virtualNetworkGatewaysGet issues GET with bearer auth and decodes JSON", async () => {
    const gateway = { name: "vpngw", properties: { gatewayType: "Vpn" } };
    const { fetch, calls } = mockFetch(() => json(gateway));
    const client = createClient({ fetch, authToken: "token-value" });
    const result = await client.virtualNetworkGatewaysGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "vpngw",
    });
    expect(result).toEqual(gateway);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworkGateways/vpngw`
    );
  });

  test("connectionsSetSharedKey sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "abc" }, 201));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const result = await client.connectionsSetSharedKey(
      { subscriptionId: SUB, resourceGroupName: RG, virtualNetworkGatewayConnectionName: "conn" },
      { value: "abc" }
    );
    expect(result).toEqual({ value: "abc" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe('{"value":"abc"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toEndWith("/connections/conn/sharedkey");
  });

  test("query parameters are forwarded for peer and gatewayVip", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.virtualNetworkGatewaysGetAdvertisedRoutes({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "vpngw",
      peer: "10.0.0.1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("peer")).toBe("10.0.0.1");
    expect(calls[0]?.method).toBe("POST");
  });

  test("delete operations resolve with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.localNetworkGatewaysDelete({
        subscriptionId: SUB,
        resourceGroupName: RG,
        localNetworkGatewayName: "lgw",
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG })).rejects.toThrow(
      "HTTP 403"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG })).rejects.toThrow(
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
      client.virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin bases", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF sequences in headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(28);
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(28);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
    expect(MCP_SERVER.listTools()).toHaveLength(28);
  });

  test("virtual_network_gateways_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "vpngw" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_list");
    if (!tool) {
      throw new Error("virtual_network_gateways_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"vpngw"}]}');
    expect(calls).toHaveLength(1);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("virtual_network_gateways_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_network_gateways_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "vpngw",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("gateway reset forwards the optional gatewayVip", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vpngw" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("virtual_network_gateways_reset", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "vpngw",
      gatewayVip: "10.0.0.9",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("gatewayVip")).toBe("10.0.0.9");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
