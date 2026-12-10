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

const scope = { resourceGroupName: "rg1", subscriptionId: "sub-1" };
const gatewayName = "vpngw";
const connectionName = "conn1";

describe("SDK endpoint manifest", () => {
  test("covers all 28 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(28);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(28);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(28);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0 && e.path.startsWith("/"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("lists connections with subscription, api-version and Accept header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "c1" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.virtualNetworkGatewayConnectionsList({ resourceGroupName: "rg1" });
    expect(result.value).toEqual([{ id: "c1" }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/connections"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("gets a gateway connection by name using per-call subscription override", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "c1", name: connectionName }));
    const client = createClient({ fetch });
    const result = await client.virtualNetworkGatewayConnectionsGet(
      { resourceGroupName: "rg1", subscriptionId: "sub-2" },
      connectionName
    );
    expect(result.name).toBe(connectionName);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/sub-2/resourceGroups/rg1/providers/Microsoft.Network/connections/${connectionName}`
    );
  });

  test("deletes a local network gateway and handles an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await expect(client.localNetworkGatewaysDelete(scope, "lgw")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/localNetworkGateways/lgw"
    );
  });

  test("sends a JSON tags body on PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.virtualNetworkGatewaysUpdateTags(scope, gatewayName, { tags: { env: "prod" } });
    expect(result.tags).toEqual({ env: "prod" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "prod" } });
  });

  test("creates or updates a virtual network gateway with a PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "gw1", properties: { activeActive: false } }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const body = { location: "westus", properties: { activeActive: false } };
    const result = await client.virtualNetworkGatewaysCreateOrUpdate(scope, gatewayName, body);
    expect(result.id).toBe("gw1");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("manages shared keys and the reset operation", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/reset") ? json({ keyLength: 128 }) : json({ value: "secret-key" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await expect(client.virtualNetworkGatewayConnectionsGetSharedKey(scope, connectionName)).resolves.toEqual({
      value: "secret-key",
    });
    await client.virtualNetworkGatewayConnectionsSetSharedKey(scope, connectionName, { value: "new-key" });
    await expect(
      client.virtualNetworkGatewayConnectionsResetSharedKey(scope, connectionName, { keyLength: 128 })
    ).resolves.toEqual({ keyLength: 128 });
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname.split("/").pop()}`)).toEqual([
      "GET sharedkey",
      "PUT sharedkey",
      "POST reset",
    ]);
  });

  test("passes optional query parameters (peer, gatewayVip) through", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", apiVersion: "2017-09-01" });
    await client.virtualNetworkGatewaysGetAdvertisedRoutes(scope, gatewayName, "10.0.0.1");
    await client.virtualNetworkGatewaysGetBgpPeerStatus(scope, gatewayName);
    await client.virtualNetworkGatewaysReset(scope, gatewayName, "10.0.0.9");
    const [advertised, bgp, reset] = calls.map((c) => new URL(c.url));
    expect(advertised?.searchParams.get("peer")).toBe("10.0.0.1");
    expect(bgp?.searchParams.get("peer")).toBeNull();
    expect(reset?.searchParams.get("gatewayVip")).toBe("10.0.0.9");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualNetworkGatewaysList(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualNetworkGatewaysList(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 3 });
    await expect(client.virtualNetworkGatewaysList(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysList(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("requires a subscription id and blocks unsafe path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../../etc/passwd" })
    ).toThrow("Unsafe path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysList(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(28);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(28);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      expect(tool.inputSchema.safeParse(42).success).toBe(false);
    }
  });

  test("list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ id: "gw1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_list");
    if (!tool) {
      throw new Error("virtual_network_gateways_list tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"id\":\"gw1\"}]}");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("virtual_network_gateways_get", { resourceGroupName: "rg1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_network_gateways_get", {
      resourceGroupName: "rg1",
      virtualNetworkGatewayName: "gw",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("reset tool forwards the optional gatewayVip query parameter", async () => {
    const seen: string[] = [];
    const { fetch } = mockFetch((url) => {
      seen.push(url.searchParams.get("gatewayVip") ?? "");
      return json({ id: "gw1" });
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const result = await server.callTool("virtual_network_gateways_reset", {
      resourceGroupName: "rg1",
      virtualNetworkGatewayName: "gw",
      gatewayVip: "10.0.0.9",
    });
    expect(result.isError).toBeUndefined();
    expect(seen).toEqual(["10.0.0.9"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(28);
  });
});
