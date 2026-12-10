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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SUB = "subid";
const RG = "resourceGroupName";
const GW = "expressRouteGatewayName";
const CONN = "connectionName";

const gatewayList = { value: [{ name: GW, location: "westus" }] };
const gateway = { name: GW, location: "westus", properties: { virtualHub: { id: "/vh" } } };
const connection = {
  name: CONN,
  properties: { expressRouteCircuitPeering: { id: "/peer" }, routingWeight: 2 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(9);
    expect(keys).toContain(
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}`
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBySubscription hits the subscription-scoped path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(gatewayList));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteGatewaysListBySubscription({ subscriptionId: SUB });
    expect(result).toEqual(gatewayList);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/expressRouteGateways`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup and get build the nested resource paths", async () => {
    const { fetch, calls } = mockFetch(() => json(gateway));
    const client = createClient({ fetch, apiVersion: "2019-01-01" });
    await client.expressRouteGatewaysListByResourceGroup({
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    await client.expressRouteGatewaysGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteGateways`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteGateways/${GW}`
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("createOrUpdate sends a JSON PUT body and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(gateway));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    await client.expressRouteGatewaysCreateOrUpdate(
      { subscriptionId: SUB, resourceGroupName: RG, expressRouteGatewayName: GW },
      gateway
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(gateway);
  });

  test("delete tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.expressRouteGatewaysDelete({
        subscriptionId: SUB,
        resourceGroupName: RG,
        expressRouteGatewayName: GW,
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("connection list/get/put/delete cover the connection subresource", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/expressRouteConnections")
        ? json({ value: [connection] })
        : json(connection)
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
      connectionName: CONN,
    };
    await client.expressRouteConnectionsList(params);
    await client.expressRouteConnectionsGet(params);
    await client.expressRouteConnectionsCreateOrUpdate(params, connection);
    await client.expressRouteConnectionsDelete(params);
    const base = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteGateways/${GW}/expressRouteConnections`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(base);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${base}/${CONN}`);
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(gatewayList)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.expressRouteGatewaysListBySubscription({ subscriptionId: SUB })
    ).resolves.toEqual(gatewayList);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .expressRouteGatewaysListBySubscription({ subscriptionId: SUB })
      .catch((err: unknown) => err);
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
    await expect(
      client.expressRouteGatewaysListBySubscription({ subscriptionId: SUB })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.expressRouteGatewaysListBySubscription({ subscriptionId: SUB })
    ).rejects.toThrow("Malformed JSON response");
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
      client.expressRouteGatewaysListBySubscription(
        { subscriptionId: SUB },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("percent-encodes path parameters", () => {
    const client = new OrchidClient();
    const url = client.buildUrl(
      `/subscriptions/${encodeURIComponent("../evil")}/providers/Microsoft.Network/expressRouteGateways`
    );
    expect(url.pathname).toContain("..%2Fevil");
    expect(url.pathname.startsWith("/subscriptions/")).toBe(true);
  });

  test("rejects empty path parameters", async () => {
    const client = new OrchidClient();
    await expect(
      client.expressRouteGatewaysGet({
        subscriptionId: "",
        resourceGroupName: RG,
        expressRouteGatewayName: GW,
      })
    ).rejects.toThrow("Path parameter must not be empty");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(gatewayList));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(
      client.expressRouteGatewaysListBySubscription({ subscriptionId: SUB })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(9);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(9);
  });

  test("every tool handler executes against the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(gateway));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const base = { subscriptionId: SUB, resourceGroupName: RG, expressRouteGatewayName: GW };
    const inputs: Record<string, unknown> = {
      express_route_gateways_list_by_subscription: { subscriptionId: SUB },
      express_route_gateways_list_by_resource_group: {
        subscriptionId: SUB,
        resourceGroupName: RG,
      },
      express_route_gateways_get: base,
      express_route_gateways_create_or_update: {
        ...base,
        body: { properties: { virtualHub: { id: "/vh" } } },
      },
      express_route_gateways_delete: base,
      express_route_connections_list: base,
      express_route_connections_get: { ...base, connectionName: CONN },
      express_route_connections_create_or_update: {
        ...base,
        connectionName: CONN,
        body: { name: CONN, properties: { expressRouteCircuitPeering: { id: "/peer" } } },
      },
      express_route_connections_delete: { ...base, connectionName: CONN },
    };
    for (const tool of tools) {
      const result = await tool.handler(inputs[tool.name]);
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(9);
  });

  test("create_or_update handler serializes the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(connection));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_connections_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
      connectionName: CONN,
      body: {
        name: CONN,
        properties: { expressRouteCircuitPeering: { id: "/peer" }, routingWeight: 2 },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(connection);
  });

  test("invalid input and HTTP failures become tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("express_route_gateways_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_gateways_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete handler reports 204 No Content", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_connections_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
      connectionName: CONN,
    });
    expect(result.content[0]?.text).toBe("204 No Content");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
