import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Json,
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

const SUBSCRIPTION = "subid";
const GROUP = "rg1";

function pathFor(operationId: string): string {
  const operation = OPERATIONS.find((entry) => entry.operationId === operationId);
  if (!operation) {
    throw new Error(`missing operation ${operationId}`);
  }
  return operation.path
    .replace("{subscriptionId}", SUBSCRIPTION)
    .replace("{resourceGroupName}", GROUP)
    .replace("{virtualNetworkGatewayConnectionName}", "conn1")
    .replace("{localNetworkGatewayName}", "lgw1")
    .replace("{virtualNetworkGatewayName}", "vpngw1");
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections",
      operationId: "VirtualNetworkGatewayConnections_List",
    });
  });
});

describe("OrchidClient", () => {
  test("substitutes path parameters and appends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.virtualNetworkGatewaysList({ resourceGroupName: GROUP });
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(pathFor("VirtualNetworkGateways_List"));
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends JSON bodies for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "conn1" }));
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION });
    const payload: Json = { location: "westus", properties: { connectionType: "IPsec" } };
    await client.virtualNetworkGatewayConnectionsCreateOrUpdate({
      resourceGroupName: GROUP,
      virtualNetworkGatewayConnectionName: "conn1",
      body: payload,
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(payload);
  });

  test("forwards optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.virtualNetworkGatewaysGetAdvertisedRoutes({
      resourceGroupName: GROUP,
      virtualNetworkGatewayName: "vpngw1",
      peer: "10.0.0.1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("peer")).toBe("10.0.0.1");
    expect(calls[0]?.method).toBe("POST");
  });

  test("rejects missing path parameters without issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.virtualNetworkGatewaysGet({ resourceGroupName: GROUP, virtualNetworkGatewayName: "g" })).rejects.toThrow(
      'Missing path parameter "subscriptionId"'
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honoring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.localNetworkGatewaysList({ resourceGroupName: GROUP })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualNetworkGatewaysList({ resourceGroupName: GROUP }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 3 });
    await expect(client.virtualNetworkGatewaysGet({ resourceGroupName: GROUP, virtualNetworkGatewayName: "g" })).rejects.toThrow(
      "HTTP 403"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysList({ resourceGroupName: GROUP })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects non-http protocols (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(client.virtualNetworkGatewaysList({ resourceGroupName: GROUP })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique snake_case identifiers", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("virtual_network_gateways_get");
    expect(names.every((name) => /^[a-z0-9_]+$/.test(name))).toBe(true);
  });

  test("handler executes the SDK call for a gateway list", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "vpngw1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const tool = tools.find((entry) => entry.operationId === "VirtualNetworkGateways_List");
    if (!tool) {
      throw new Error("gateway list tool missing");
    }
    const result = await tool.handler({ resourceGroupName: GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"vpngw1"}]}');
    expect(calls).toHaveLength(1);
  });

  test("handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const failure = await server.callTool("virtual_network_gateways_get", {
      resourceGroupName: GROUP,
      virtualNetworkGatewayName: "vpngw1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("handler validates input and required parameters", async () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUBSCRIPTION }));
    const invalid = await server.callTool("virtual_network_gateways_list", { extra: true });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("virtual_network_gateways_list", {});
    expect(missing.isError).toBe(true);
    expect(missing.content[0]?.text).toContain("resourceGroupName");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
